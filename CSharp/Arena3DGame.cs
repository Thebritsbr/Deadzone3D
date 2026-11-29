// Arena3DGame.cs — Deadzone3D arena rendered with MonoGame (C# 3D engine).
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Color = Microsoft.Xna.Framework.Color;
using Keys = Microsoft.Xna.Framework.Input.Keys;
using ButtonState = Microsoft.Xna.Framework.Input.ButtonState;

namespace Deadzone2D
{
    public sealed record ArenaOptions(
        List<(string Id, string Nick)> Remotes,
        Action<float, float, float, string, bool>? OnState,
        Action<float, float, float, float>? OnShot,
        Action<int>? OnEnd);

    public sealed class Arena3DGame : Game
    {
        public static Arena3DGame? Current { get; private set; }
        private readonly ArenaOptions _options;
        private readonly GraphicsDeviceManager _gfx;
        private BasicEffect _effect = null!;
        private VertexBuffer _cube = null!;
        private IndexBuffer _cubeIdx = null!;
        private VertexBuffer _sphere = null!;
        private IndexBuffer _sphereIdx = null!;
        private int _cubeTriCount, _sphereTriCount;

        private struct Fighter { public Vector3 Pos; public float Rot, Hp, Cd, Speed; public bool Dead; }
        private struct Bullet { public Vector3 Pos, Dir; public float Life; }
        private readonly List<Fighter> _enemies = new();
        private List<Bullet> _bullets = new();
        private Vector3 _player = new(0, 0, 0);
        private float _playerRot, _hp = 100, _fireCd, _reload, _spawnT, _angles;
        private int _kills, _mag = 12, _reserve = 60;
        private SpriteBatch _batch = null!;
        private Texture2D _hudTex = null!;
        private string _hudText = "";
        private bool _over;
        private MouseState _prevMouse;
        private Matrix _view, _proj;

        private struct Box { public Vector3 C; public Vector3 S; }
        private readonly List<Box> _walls = new();
        private struct RemoteFighter { public string Id; public Vector3 Pos; public float Rot; public bool Firing; }
        private readonly List<RemoteFighter> _remotes = new();
        private float _stateT;

        public Arena3DGame(ArenaOptions? options = null)
        {
            _options = options ?? new ArenaOptions(new List<(string, string)>(), null, null, null);
            Current = this;
            Exiting += (_s, _e) => HandleExit();
            foreach (var r in _options.Remotes)
                _remotes.Add(new RemoteFighter { Id = r.Id, Pos = new Vector3(-18, 0, -18) });
            _gfx = new GraphicsDeviceManager(this);
            _gfx.PreferredBackBufferWidth = 1280;
            _gfx.PreferredBackBufferHeight = 720;
            IsMouseVisible = true;
            Window.Title = "Deadzone3D — Arena";
            Content.RootDirectory = "Content";
        }

        protected override void Initialize()
        {
            BuildMeshes();
            BuildArena();
            _prevMouse = Mouse.GetState();
            base.Initialize();
        }

        private void BuildArena()
        {
            _walls.Clear();
            void Add(float x, float z, float w, float d, float h)
            {
                _walls.Add(new Box { C = new Vector3(x, h / 2, z), S = new Vector3(w, h, d) });
            }
            Add(0, -24, 50, 2, 3); Add(0, 24, 50, 2, 3);
            Add(-24, 0, 2, 50, 3); Add(24, 0, 2, 50, 3);
            Add(-12, -10, 6, 2, 1.6f); Add(10, -12, 2, 7, 1.6f);
            Add(-8, 10, 7, 2, 1.6f); Add(13, 9, 3, 6, 1.6f);
            Add(0, 0, 4, 2, 1.6f);
            Add(-17, -17, 7, 6, 4); Add(17, -17, 7, 6, 4);
            Add(-17, 17, 7, 6, 4); Add(17, 17, 7, 6, 4);
            Add(-5, -15, 2.4f, 4.2f, 0.9f); Add(6, -8, 2.4f, 4.2f, 0.9f);
            Add(-14, 4, 2.4f, 4.2f, 0.9f); Add(5, 14, 2.4f, 4.2f, 0.9f);
            Add(3, -5, 1.4f, 1.4f, 1.4f); Add(-7, -4, 1.4f, 1.4f, 1.4f);
        }

        private void BuildMeshes()
        {
            var verts = new List<VertexPositionNormalTexture>();
            var idx = new List<int>();
            // unit cube centered at origin, side 1
            Vector3[] n = { Vector3.Forward, Vector3.Backward, Vector3.Left, Vector3.Right, Vector3.Up, Vector3.Down };
            for (int f = 0; f < 6; f++)
            {
                Vector3 a, b, c, d;
                switch (f)
                {
                    case 0: a = new(-.5f,-.5f,.5f); b = new(.5f,-.5f,.5f); c = new(.5f,.5f,.5f); d = new(-.5f,.5f,.5f); break;
                    case 1: a = new(.5f,-.5f,-.5f); b = new(-.5f,-.5f,-.5f); c = new(-.5f,.5f,-.5f); d = new(.5f,.5f,-.5f); break;
                    case 2: a = new(-.5f,-.5f,-.5f); b = new(-.5f,-.5f,.5f); c = new(-.5f,.5f,.5f); d = new(-.5f,.5f,-.5f); break;
                    case 3: a = new(.5f,-.5f,.5f); b = new(.5f,-.5f,-.5f); c = new(.5f,.5f,-.5f); d = new(.5f,.5f,.5f); break;
                    case 4: a = new(-.5f,.5f,.5f); b = new(.5f,.5f,.5f); c = new(.5f,.5f,-.5f); d = new(-.5f,.5f,-.5f); break;
                    default: a = new(-.5f,-.5f,-.5f); b = new(.5f,-.5f,-.5f); c = new(.5f,-.5f,.5f); d = new(-.5f,-.5f,.5f); break;
                }
                int s = verts.Count;
                verts.Add(new VertexPositionNormalTexture(a, n[f], Vector2.Zero));
                verts.Add(new VertexPositionNormalTexture(b, n[f], Vector2.UnitX));
                verts.Add(new VertexPositionNormalTexture(c, n[f], Vector2.One));
                verts.Add(new VertexPositionNormalTexture(d, n[f], Vector2.UnitY));
                idx.Add(s); idx.Add(s + 1); idx.Add(s + 2);
                idx.Add(s); idx.Add(s + 2); idx.Add(s + 3);
            }
            _cube = new VertexBuffer(GraphicsDevice, VertexPositionNormalTexture.VertexDeclaration, verts.Count, BufferUsage.WriteOnly);
            _cube.SetData(verts.ToArray());
            _cubeTriCount = idx.Count / 3;
            _cubeIdx = new IndexBuffer(GraphicsDevice, IndexElementSize.SixteenBits, idx.Count, BufferUsage.WriteOnly);
            _cubeIdx.SetData(idx.Select(i => (ushort)i).ToArray());

            // UV sphere radius .5
            verts.Clear(); idx.Clear();
            const int seg = 12, rings = 8;
            for (int y = 0; y <= rings; y++)
            {
                float v = (float)y / rings, phi = v * MathHelper.Pi;
                for (int x = 0; x <= seg; x++)
                {
                    float u = (float)x / seg, th = u * MathHelper.TwoPi;
                    var p = new Vector3((float)(Math.Sin(phi) * Math.Cos(th)) * .5f,
                                        (float)Math.Cos(phi) * .5f,
                                        (float)(Math.Sin(phi) * Math.Sin(th)) * .5f);
                    verts.Add(new VertexPositionNormalTexture(p, Vector3.Normalize(p), new Vector2(u, v)));
                }
            }
            for (int y = 0; y < rings; y++)
                for (int x = 0; x < seg; x++)
                {
                    int a = y * (seg + 1) + x, b = a + 1, c = a + seg + 1, d = c + 1;
                    idx.Add(a); idx.Add(c); idx.Add(b); idx.Add(b); idx.Add(c); idx.Add(d);
                }
            _sphere = new VertexBuffer(GraphicsDevice, VertexPositionNormalTexture.VertexDeclaration, verts.Count, BufferUsage.WriteOnly);
            _sphere.SetData(verts.ToArray());
            _sphereTriCount = idx.Count / 3;
            _sphereIdx = new IndexBuffer(GraphicsDevice, IndexElementSize.SixteenBits, idx.Count, BufferUsage.WriteOnly);
            _sphereIdx.SetData(idx.Select(i => (ushort)i).ToArray());

            _effect = new BasicEffect(GraphicsDevice)
            {
                LightingEnabled = true,
                TextureEnabled = false,
                VertexColorEnabled = false,
                AmbientLightColor = new Vector3(.65f, .7f, .78f),
                DiffuseColor = Vector3.One,
                SpecularColor = new Vector3(.2f),
                SpecularPower = 24f
            };
            _effect.DirectionalLight0.Enabled = true;
            _effect.DirectionalLight0.Direction = new Vector3(-.5f, -1f, -.4f);
            _effect.DirectionalLight0.DiffuseColor = Vector3.One;
            _effect.DirectionalLight1.Enabled = true;
            _effect.DirectionalLight1.Direction = new Vector3(.6f, -.8f, .5f);
            _effect.DirectionalLight1.DiffuseColor = new Vector3(.45f, .5f, .6f);
        }

        protected override void LoadContent()
        {
            _batch = new SpriteBatch(GraphicsDevice);
            _hudTex = new Texture2D(GraphicsDevice, 1, 1);
            _hudTex.SetData(new[] { Color.White });
            base.LoadContent();
        }

        private void RefreshHud()
        {
            string s = $"HP {_hp:0}    KILLS {_kills}    AMMO {_mag} / {_reserve}    WASD MOVE  MOUSE AIM  CLICK FIRE  R RELOAD  ESC EXIT";
            if (s == _hudText) return;
            _hudText = s;
            using var bmp = new System.Drawing.Bitmap(1280, 34);
            using var gr = System.Drawing.Graphics.FromImage(bmp);
            gr.Clear(System.Drawing.Color.Transparent);
            gr.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAlias;
            using var font = new System.Drawing.Font("Arial Narrow", 17f, System.Drawing.FontStyle.Bold);
            using var brush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(236, 232, 225));
            gr.DrawString(s, font, brush, 12, 4);
            using var ms = new MemoryStream();
            bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
            ms.Position = 0;
            _hudTex = Texture2D.FromStream(GraphicsDevice, ms);
        }

        private bool Blocked(float x, float z)
        {
            foreach (var b in _walls)
                if (Math.Abs(x - b.C.X) < b.S.X / 2 && Math.Abs(z - b.C.Z) < b.S.Z / 2) return true;
            return false;
        }

        protected override void Update(GameTime gameTime)
        {
            float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;
            if (dt > .05f) dt = .05f;
            var kb = Keyboard.GetState();
            if (kb.IsKeyDown(Keys.Escape)) { Exit(); return; }
            if (_over) { if (kb.IsKeyDown(Keys.Enter) || kb.IsKeyDown(Keys.R)) Reset(); return; }

            float speed = (kb.IsKeyDown(Keys.LeftShift) ? 9f : 6f) * dt;
            float dx = 0, dz = 0;
            if (kb.IsKeyDown(Keys.W)) dz -= 1;
            if (kb.IsKeyDown(Keys.S)) dz += 1;
            if (kb.IsKeyDown(Keys.A)) dx -= 1;
            if (kb.IsKeyDown(Keys.D)) dx += 1;
            if (dx != 0 || dz != 0)
            {
                float l = (float)Math.Sqrt(dx * dx + dz * dz);
                float nx = _player.X + dx / l * speed, nz = _player.Z + dz / l * speed;
                if (!Blocked(nx, _player.Z)) _player.X = MathHelper.Clamp(nx, -22, 22);
                if (!Blocked(_player.X, nz)) _player.Z = MathHelper.Clamp(nz, -22, 22);
                _angles += dt * 9f;
            }

            // Mouse aim via ray -> ground plane
            var ms = Mouse.GetState();
            var ray = GetMouseRay(ms);
            float t = -ray.Position.Y / ray.Direction.Y;
            var hit = ray.Position + ray.Direction * t;
            var aim = new Vector3(hit.X - _player.X, 0, hit.Z - _player.Z);
            if (aim.LengthSquared() > .01f) _playerRot = (float)Math.Atan2(aim.X, aim.Z);

            if (_fireCd > 0) _fireCd -= dt;
            if (_reload > 0)
            {
                _reload -= dt;
                if (_reload <= 0) { int add = Math.Min(12 - _mag, _reserve); _mag += add; _reserve -= add; }
            }
            if (ms.LeftButton == ButtonState.Pressed && _fireCd <= 0 && _reload <= 0)
            {
                if (_mag <= 0) _reload = 1.1f;
                else
                {
                    _mag--; _fireCd = .12f;
                    var dir = aim.LengthSquared() > .01f ? Vector3.Normalize(aim) : new Vector3(0, 0, 1);
                    _bullets.Add(new Bullet { Pos = _player + new Vector3(0, 1.2f, 0) + dir * 1.4f, Dir = dir, Life = 1.4f });
                    var (snx, sny) = ToNet(_player);
                    _options.OnShot?.Invoke(snx, sny, _playerRot, 26f);
                }
            }
            _stateT -= dt;
            if (_stateT <= 0)
            {
                _stateT = .1f;
                var (nx, ny) = ToNet(_player);
                _options.OnState?.Invoke(nx, ny, _playerRot, "Glock", ms.LeftButton == ButtonState.Pressed);
            }
            _prevMouse = ms;

            var shots = _bullets.ToArray();
            for (int bi = 0; bi < shots.Length; bi++)
            {
                var b = shots[bi];
                b.Pos += b.Dir * 34f * dt; b.Life -= dt;
                for (int i = 0; i < _enemies.Count; i++)
                {
                    var e = _enemies[i];
                    if (!e.Dead && Math.Abs(b.Pos.X - e.Pos.X) < 1.2f && Math.Abs(b.Pos.Z - e.Pos.Z) < 1.2f)
                    {
                        e.Hp -= 25; b.Life = 0;
                        if (e.Hp <= 0) { e.Dead = true; _kills++; }
                        _enemies[i] = e; break;
                    }
                }
                shots[bi] = b;
            }
            _bullets = shots.Where(b => b.Life > 0).ToList();
            _enemies.RemoveAll(e => e.Dead);

            _spawnT -= dt;
            if (_spawnT <= 0) { _spawnT = 1.1f; if (_enemies.Count < 9) Spawn(); }
            for (int i = 0; i < _enemies.Count; i++)
            {
                var e = _enemies[i];
                var to = new Vector3(_player.X - e.Pos.X, 0, _player.Z - e.Pos.Z);
                if (to.LengthSquared() > .01f)
                {
                    to.Normalize();
                    float nx = e.Pos.X + to.X * e.Speed * dt, nz = e.Pos.Z + to.Z * e.Speed * dt;
                    if (!Blocked(nx, e.Pos.Z)) e.Pos.X = nx;
                    if (!Blocked(e.Pos.X, nz)) e.Pos.Z = nz;
                    e.Rot = (float)Math.Atan2(to.X, to.Z);
                }
                if (e.Cd > 0) e.Cd -= dt;
                if (Vector3.Distance(new Vector3(e.Pos.X, 0, e.Pos.Z), new Vector3(_player.X, 0, _player.Z)) < 1.6f && e.Cd <= 0)
                {
                    _hp -= 12; e.Cd = .7f;
                    if (_hp <= 0) { _hp = 0; _over = true; }
                }
                _enemies[i] = e;
            }
            _view = Matrix.CreateLookAt(new Vector3(_player.X, 26, _player.Z + 20), new Vector3(_player.X, 0, _player.Z), Vector3.Up);
            _proj = Matrix.CreatePerspectiveFieldOfView(MathHelper.ToRadians(55), GraphicsDevice.Viewport.AspectRatio, .1f, 200f);
            base.Update(gameTime);
        }

        private Ray GetMouseRay(MouseState ms)
        {
            var near = new Vector3(ms.X, ms.Y, 0);
            var far = new Vector3(ms.X, ms.Y, 1);
            var inv = Matrix.Invert(_view * _proj);
            var pn = Vector3.Transform(near, inv);
            var pf = Vector3.Transform(far, inv);
            return new Ray(pn, Vector3.Normalize(pf - pn));
        }

        private void Spawn()
        {
            float a = (float)(new Random().NextDouble() * Math.PI * 2), r = 17 + (float)new Random().NextDouble() * 4;
            _enemies.Add(new Fighter { Pos = new Vector3((float)Math.Cos(a) * r, 0, (float)Math.Sin(a) * r), Hp = 45, Speed = 2.4f + (float)new Random().NextDouble() * 1.4f });
        }

        private void Reset()
        {
            _hp = 100; _kills = 0; _mag = 12; _reserve = 60; _over = false;
            _player = Vector3.Zero; _enemies.Clear(); _bullets.Clear(); _spawnT = 0;
        }

        // Normalized server coordinates (0..1) are mapped into the -22..22 arena.
        private static Vector3 ToWorld(float nx, float ny) => new((nx - .5f) * 44f, 0, (ny - .5f) * 44f);
        private static (float, float) ToNet(Vector3 p) => ((p.X + 22f) / 44f, (p.Z + 22f) / 44f);

        public void ApplyRemoteState(string id, float x, float y, float angle, string weapon, bool firing)
        {
            for (int i = 0; i < _remotes.Count; i++)
                if (_remotes[i].Id == id)
                {
                    var r = _remotes[i];
                    r.Pos = ToWorld(x, y); r.Rot = angle; r.Firing = firing;
                    _remotes[i] = r; return;
                }
            _remotes.Add(new RemoteFighter { Id = id, Pos = ToWorld(x, y), Rot = angle, Firing = firing });
        }

        public void ApplyRemoteShot(float x, float y, float angle, float damage)
        {
            var p = ToWorld(x, y);
            var dir = new Vector3((float)Math.Sin(angle), 0, (float)Math.Cos(angle));
            _bullets.Add(new Bullet { Pos = p + new Vector3(0, 1.2f, 0) + dir * 1.4f, Dir = dir, Life = 1.4f });
        }

        private void HandleExit()
        {
            try { _options.OnEnd?.Invoke(_kills); } catch { }
            Current = null;
        }

        private void DrawBox(Vector3 center, Vector3 size, Color color, float rot = 0)
        {
            _effect.World = Matrix.CreateRotationY(rot) * Matrix.CreateScale(size) * Matrix.CreateTranslation(center);
            _effect.DiffuseColor = color.ToVector3();
            foreach (var pass in _effect.CurrentTechnique.Passes)
            {
                pass.Apply();
                GraphicsDevice.SetVertexBuffer(_cube);
                GraphicsDevice.Indices = _cubeIdx;
                GraphicsDevice.DrawIndexedPrimitives(PrimitiveType.TriangleList, 0, 0, _cubeTriCount);
            }
        }
        private void DrawSphere(Vector3 center, float scale, Color color)
        {
            _effect.World = Matrix.CreateScale(scale) * Matrix.CreateTranslation(center);
            _effect.DiffuseColor = color.ToVector3();
            foreach (var pass in _effect.CurrentTechnique.Passes)
            {
                pass.Apply();
                GraphicsDevice.SetVertexBuffer(_sphere);
                GraphicsDevice.Indices = _sphereIdx;
                GraphicsDevice.DrawIndexedPrimitives(PrimitiveType.TriangleList, 0, 0, _sphereTriCount);
            }
        }
        private void DrawPerson(Vector3 p, float rot, Color body, Color accent)
        {
            var yaw = Matrix.CreateRotationY(rot);
            Vector3 Local(float x, float y, float z) => Vector3.Transform(new Vector3(x, y, z), yaw) + p;
            DrawBox(Local(0, 1.35f, 0), new Vector3(.85f, 1f, .5f), body, rot);
            DrawBox(Local(0, 1.45f, 0), new Vector3(.87f, .12f, .52f), accent, rot);
            DrawSphere(Local(0, 2.15f, 0), .64f, new Color(216, 184, 154));
            float sw = (float)Math.Sin(_angles) * .5f;
            DrawBox(Local(-.24f, .72f, sw * .3f), new Vector3(.26f, .95f, .26f), new Color(42, 53, 64), rot + sw);
            DrawBox(Local(.24f, .72f, -sw * .3f), new Vector3(.26f, .95f, .26f), new Color(42, 53, 64), rot - sw);
            DrawBox(Local(-.56f, 1.7f, -sw * .2f), new Vector3(.22f, .85f, .22f), body, rot - sw * .6f);
            DrawBox(Local(.56f, 1.7f, sw * .2f), new Vector3(.22f, .85f, .22f), body, rot + sw * .6f);
            DrawBox(Local(.78f, 1.85f, .55f), new Vector3(.35f, .35f, 2.2f), accent, rot);
        }

        protected override void Draw(GameTime gameTime)
        {
            GraphicsDevice.Clear(new Color(15, 25, 35));
            _effect.View = _view; _effect.Projection = _proj;
            DrawBox(new Vector3(0, -0.1f, 0), new Vector3(80, .2f, 80), new Color(24, 35, 47));
            foreach (var b in _walls) DrawBox(b.C, b.S, b.S.Y > 2 ? new Color(42, 55, 66) : new Color(58, 44, 38));
            DrawPerson(_player, _playerRot, new Color(236, 232, 225), new Color(255, 70, 85));
            foreach (var e in _enemies) DrawPerson(e.Pos, e.Rot, new Color(255, 70, 85), new Color(122, 16, 28));
            foreach (var r in _remotes) DrawPerson(r.Pos, r.Rot, new Color(77, 201, 240), new Color(42, 143, 181));
            foreach (var b in _bullets) DrawSphere(b.Pos, .44f, new Color(245, 197, 66));
            RefreshHud();
            _batch.Begin();
            _batch.Draw(_hudTex, new Microsoft.Xna.Framework.Rectangle(0, 22, 1280, 34), Color.White);
            _batch.End();
            base.Draw(gameTime);
        }
    }
}
