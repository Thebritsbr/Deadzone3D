// Arena3DGame.cs — Deadzone3D third-person hero arena (MonoGame / C# engine).
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Input;
using Color = Microsoft.Xna.Framework.Color;
using Keys = Microsoft.Xna.Framework.Input.Keys;
using ButtonState = Microsoft.Xna.Framework.Input.ButtonState;
using XnaRectangle = Microsoft.Xna.Framework.Rectangle;

namespace Deadzone2D
{
    public sealed record ArenaOptions(
        List<(string Id, string Nick)> Remotes,
        Action<float, float, float, string, bool>? OnState,
        Action<float, float, float, float>? OnShot,
        Action<int>? OnEnd,
        string Mode = "1v1",
        int TeamSize = 1,
        string WeaponId = "glock",
        string SkinId = "default");

    public sealed class Arena3DGame : Game
    {
        public static Arena3DGame? Current { get; private set; }

        private readonly ArenaOptions _options;
        private readonly GraphicsDeviceManager _gfx;
        private BasicEffect _effect = null!;
        private SpriteBatch _batch = null!;
        private Texture2D _pixel = null!, _floorTex = null!, _wallTex = null!, _crateTex = null!;
        private Texture2D _hudTex = null!, _reticleTex = null!;
        private VertexBuffer _cube = null!, _sphere = null!, _plane = null!;
        private IndexBuffer _cubeIdx = null!, _sphereIdx = null!, _planeIdx = null!;
        private int _cubeTris, _sphereTris, _planeTris;
        private VertexPositionNormalTexture[] _cubeTemplate = null!;
        private int[] _cubeIndexTemplate = null!;
        private VertexBuffer _staticWalls = null!, _staticWood = null!;
        private IndexBuffer _staticWallsIdx = null!, _staticWoodIdx = null!;
        private int _staticWallsTris, _staticWoodTris;
        private SoundEffect _shotSound = null!, _reloadSound = null!, _hitSound = null!;

        private struct Fighter { public Vector3 Pos; public float Rot, Hp, Cd, Speed, Walk; public bool Dead; }
        private struct Bullet { public Vector3 Pos, Dir; public float Life; public bool Friendly; }
        private struct Particle { public Vector3 Pos, Vel; public float Life; public Color Color; public float Size; }
        private struct RemoteFighter { public string Id; public Vector3 Pos; public float Rot; public bool Firing; }
        private struct Box { public Vector3 C, S; public int Surface; }

        private readonly List<Fighter> _enemies = new();
        private List<Bullet> _bullets = new();
        private readonly List<Particle> _particles = new();
        private readonly List<RemoteFighter> _remotes = new();
        private readonly List<Box> _solids = new();

        private Vector3 _player = new(0, 0, 0);
        private float _yaw, _pitch, _hp = 100, _fireCd, _reloadT, _walkT;
        private float _recoil, _bob, _ads, _hurtFlash, _hitFlash, _muzzleFlash, _stateT;
        private float _introTimer, _introDuration;
        private Vector3 _cameraPos, _cameraTarget, _aimForward = Vector3.Forward;
        private int _kills, _mag = 12, _reserve = 60, _shotsFired;
        private bool _over;
        private MouseState _prevMouse;
        private KeyboardState _prevKeys;
        private Matrix _view, _proj;
        private string _hudText = "", _feedText = "";
        private float _feedT;
        private bool _chatOpen, _scoreOpen, _botsActive = true, _loadoutOpen, _loading = true, _mouseLocked = true, _skipMouse = true;
        private float _loadingT = 1.8f;
        private int _botCount;
        private int _weaponIndex;
        private Color _weaponSkinTint = new(220, 224, 238);
        private readonly (string Name, int Damage, int Mag, float Fire, Color Color, string Kind, string Model)[] _weapons =
        {
            ("GLOCK-18", 26, 12, .17f, new Color(255, 70, 85), "pistol", "Glock.obj"),
            ("MP40", 18, 32, .085f, new Color(255, 205, 120), "smg", "Mp40.obj"),
            ("AK-47", 33, 30, .12f, new Color(245, 166, 92), "rifle", "Ak47.obj"),
            ("AWM", 90, 5, 1.25f, new Color(150, 235, 255), "sniper", "Sniper_AWM.obj"),
            ("MINI UZI", 15, 32, .06f, new Color(255, 220, 140), "uzi", "Mini-Uzi.obj")
        };
        private ObjMesh[] _gunModels = null!;
        private ObjMesh? _characterModel;
        private ObjMesh? _mapModel;
        private Texture2D? _weaponTex;
        private readonly Dictionary<string, Texture2D> _texts = new();




        private int W => GraphicsDevice.Viewport.Width;
        private int H => GraphicsDevice.Viewport.Height;
        private XnaRectangle ExitBtn => new(W - 190, 22, 170, 34);
        private XnaRectangle ChatBtn => new(W - 190, 64, 170, 34);
        private XnaRectangle ScoreBtn => new(W - 190, 106, 170, 34);
        private XnaRectangle TrainBtn => new(W - 190, 148, 170, 34);
        private XnaRectangle LoadoutBtn => new(W - 190, 190, 170, 34);
        private XnaRectangle AgainBtn => new(W / 2 - 220, H / 2 + 40, 200, 56);
        private XnaRectangle LobbyBtn => new(W / 2 + 20, H / 2 + 40, 200, 56);
        private XnaRectangle LoadoutPanel => new(W / 2 - 240, H / 2 - 215, 480, 430);

        private const float Eye = 1.72f;
        private static readonly Vector3 ArenaMin = new(-22, 0, -22), ArenaMax = new(22, 0, 22);

        public Arena3DGame(ArenaOptions? options = null)
        {
            _options = options ?? new ArenaOptions(new List<(string, string)>(), null, null, null);
            string wantedWeapon = AccountStore.GunId(_options.WeaponId);
            int chosenWeapon = Array.FindIndex(_weapons, w =>
                AccountStore.GunId(System.IO.Path.GetFileNameWithoutExtension(w.Model)) == wantedWeapon);
            _weaponIndex = chosenWeapon >= 0 ? chosenWeapon : 0;
            _mag = _weapons[_weaponIndex].Mag;
            _reserve = _mag * 5;
            _weaponSkinTint = SkinTint(_options.SkinId);
            Current = this;
            Exiting += (_s, _e) => HandleExit();
            foreach (var r in _options.Remotes)
                _remotes.Add(new RemoteFighter { Id = r.Id, Pos = new Vector3(-18, 0, -18) });
            // Lightweight profile for low-end integrated graphics.
            _gfx = new GraphicsDeviceManager(this)
            {
                PreferredBackBufferWidth = 960,
                PreferredBackBufferHeight = 540,
                PreferMultiSampling = false
            };
            IsFixedTimeStep = true;
            TargetElapsedTime = System.TimeSpan.FromMilliseconds(33); // ~30 FPS cap
            IsMouseVisible = false;
            Window.Title = "Deadzone3D — Hero Combat";
            _introDuration = _introTimer = IsRoyale ? 6.5f : 0f;
            Content.RootDirectory = "Content";
        }

        private bool IsRoyale => string.Equals(_options.Mode, "royale", StringComparison.OrdinalIgnoreCase) ||
                                 string.Equals(_options.Mode, "DeadRoyale", StringComparison.OrdinalIgnoreCase);

        private static Color SkinTint(string? skinId)
        {
            string skin = (skinId ?? "default").ToLowerInvariant();
            if (skin.Contains("amber")) return new Color(244, 163, 59);
            if (skin.Contains("neon")) return new Color(76, 226, 255);
            if (skin.Contains("rust")) return new Color(157, 100, 67);
            return new Color(207, 216, 235);
        }

        private string ModeTitle => _options.Mode switch
        {
            "1v1" => "DEAL DUO  /  1V1",
            "2v2" => "DEAL DUO  /  2V2",
            "squad" or "SquadBattle" => "DEAD SQUAD",
            "royale" or "DeadRoyale" => "DEAD ROYALE",
            _ => "DEADZONE MATCH"
        };

        protected override void Initialize()
        {
            try
            {
                Window.IsBorderless = true;
                Window.Position = Microsoft.Xna.Framework.Point.Zero;
            }
            catch { }
            BuildMeshes();
            BuildTextures();
            BuildSounds();
            BuildArena();
            BuildStaticMeshes();
            SpawnModeBots();
            _prevMouse = Mouse.GetState();
            _prevKeys = Keyboard.GetState();
            Mouse.SetPosition(GraphicsDevice.Viewport.Width / 2, GraphicsDevice.Viewport.Height / 2);
            base.Initialize();
        }

        // ---------- geometry ----------
        private void BuildMeshes()
        {
            var verts = new List<VertexPositionNormalTexture>();
            var idx = new List<int>();
            Vector3[] n = { Vector3.Forward, Vector3.Backward, Vector3.Left, Vector3.Right, Vector3.Up, Vector3.Down };
            for (int f = 0; f < 6; f++)
            {
                Vector3 a, b, c, d;
                switch (f)
                {
                    case 0: a = new(-.5f, -.5f, .5f); b = new(.5f, -.5f, .5f); c = new(.5f, .5f, .5f); d = new(-.5f, .5f, .5f); break;
                    case 1: a = new(.5f, -.5f, -.5f); b = new(-.5f, -.5f, -.5f); c = new(-.5f, .5f, -.5f); d = new(.5f, .5f, -.5f); break;
                    case 2: a = new(-.5f, -.5f, -.5f); b = new(-.5f, -.5f, .5f); c = new(-.5f, .5f, .5f); d = new(-.5f, .5f, -.5f); break;
                    case 3: a = new(.5f, -.5f, .5f); b = new(.5f, -.5f, -.5f); c = new(.5f, .5f, -.5f); d = new(.5f, .5f, .5f); break;
                    case 4: a = new(-.5f, .5f, .5f); b = new(.5f, .5f, .5f); c = new(.5f, .5f, -.5f); d = new(-.5f, .5f, -.5f); break;
                    default: a = new(-.5f, -.5f, -.5f); b = new(.5f, -.5f, -.5f); c = new(.5f, -.5f, .5f); d = new(-.5f, -.5f, .5f); break;
                }
                int s = verts.Count;
                verts.Add(new(a, n[f], Vector2.Zero));
                verts.Add(new(b, n[f], Vector2.UnitX));
                verts.Add(new(c, n[f], Vector2.One));
                verts.Add(new(d, n[f], Vector2.UnitY));
                idx.Add(s); idx.Add(s + 1); idx.Add(s + 2);
                idx.Add(s); idx.Add(s + 2); idx.Add(s + 3);
            }
            SetMesh(ref _cube, ref _cubeIdx, verts, idx, out _cubeTris);
            _cubeTemplate = verts.ToArray();
            _cubeIndexTemplate = idx.ToArray();

            verts.Clear(); idx.Clear();
            const int seg = 14, rings = 9;
            for (int y = 0; y <= rings; y++)
            {
                float v = (float)y / rings, phi = v * MathHelper.Pi;
                for (int x = 0; x <= seg; x++)
                {
                    float u = (float)x / seg, th = u * MathHelper.TwoPi;
                    var p = new Vector3((float)(Math.Sin(phi) * Math.Cos(th)) * .5f,
                                        (float)Math.Cos(phi) * .5f,
                                        (float)(Math.Sin(phi) * Math.Sin(th)) * .5f);
                    verts.Add(new(p, Vector3.Normalize(p), new Vector2(u, v)));
                }
            }
            for (int y = 0; y < rings; y++)
                for (int x = 0; x < seg; x++)
                {
                    int a = y * (seg + 1) + x, b = a + 1, c = a + seg + 1, d = c + 1;
                    idx.Add(a); idx.Add(c); idx.Add(b); idx.Add(b); idx.Add(c); idx.Add(d);
                }
            SetMesh(ref _sphere, ref _sphereIdx, verts, idx, out _sphereTris);

            verts.Clear(); idx.Clear();
            verts.Add(new(new Vector3(-.5f, 0, -.5f), Vector3.Up, new Vector2(0, 0)));
            verts.Add(new(new Vector3(.5f, 0, -.5f), Vector3.Up, new Vector2(1, 0)));
            verts.Add(new(new Vector3(.5f, 0, .5f), Vector3.Up, new Vector2(1, 1)));
            verts.Add(new(new Vector3(-.5f, 0, .5f), Vector3.Up, new Vector2(0, 1)));
            idx.AddRange(new[] { 0, 2, 1, 0, 3, 2 });
            SetMesh(ref _plane, ref _planeIdx, verts, idx, out _planeTris);
        }

        private void SetMesh(ref VertexBuffer vb, ref IndexBuffer ib,
            List<VertexPositionNormalTexture> v, List<int> i, out int tris)
        {
            tris = i.Count / 3;
            vb = new VertexBuffer(GraphicsDevice, VertexPositionNormalTexture.VertexDeclaration, v.Count, BufferUsage.WriteOnly);
            vb.SetData(v.ToArray());
            ib = new IndexBuffer(GraphicsDevice, IndexElementSize.SixteenBits, i.Count, BufferUsage.WriteOnly);
            ib.SetData(i.Select(x => (ushort)x).ToArray());
        }

        private Texture2D MakeTexture(int size, Func<int, int, System.Drawing.Color> paint)
        {
            using var bmp = new System.Drawing.Bitmap(size, size);
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++) bmp.SetPixel(x, y, paint(x, y));
            using var ms = new MemoryStream();
            bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
            ms.Position = 0;
            return Texture2D.FromStream(GraphicsDevice, ms);
        }

        private void BuildTextures()
        {
            _pixel = new Texture2D(GraphicsDevice, 1, 1);
            _pixel.SetData(new[] { Color.White });

            _floorTex = MakeTexture(64, (x, y) =>
            {
                bool grout = x % 32 < 2 || y % 32 < 2;
                int speck = ((x * 13 + y * 7) % 9);
                int c = grout ? 52 : 86 + speck * 4;
                return System.Drawing.Color.FromArgb(c, c + 8, c + 16);
            });
            _wallTex = MakeTexture(64, (x, y) =>
            {
                // Smooth concrete panels with a soft vertical seam and fine grain.
                bool seam = x % 64 < 2 || y % 64 < 2;
                int grain = ((x * 17 + y * 31) % 7) - 3;
                int c = seam ? 70 + grain : 104 + grain;
                return System.Drawing.Color.FromArgb(c, c + 6, c + 14);
            });
            _crateTex = MakeTexture(32, (x, y) =>
            {
                bool edge = x < 2 || y < 2 || x > 61 || y > 61;
                bool plank = y % 16 < 2;
                bool nail = (x % 32 < 3 || x % 32 > 28) && (y % 16 == 6 || y % 16 == 10);
                int c = edge ? 74 : plank ? 96 : 150 + ((x / 8) % 8) * 4;
                if (nail) return System.Drawing.Color.FromArgb(60, 55, 48);
                return System.Drawing.Color.FromArgb(c, (int)(c * .74), (int)(c * .46));
            });
            GraphicsDevice.SamplerStates[0] = SamplerState.PointClamp;

            _reticleTex = MakeTexture(16, (x, y) =>
            {
                int cx = 16, cy = 16, d = Math.Abs(x - cx) + Math.Abs(y - cy);
                bool on = (Math.Abs(x - cx) <= 1 && (Math.Abs(y - cy) >= 8 && Math.Abs(y - cy) <= 12)) ||
                          (Math.Abs(y - cy) <= 1 && (Math.Abs(x - cx) >= 8 && Math.Abs(x - cx) <= 12)) ||
                          (d <= 1);
                return on ? System.Drawing.Color.FromArgb(255, 236, 232, 225) : System.Drawing.Color.Transparent;
            });
            RefreshHud(true);
        }

        private static byte[] MakeWav(int freq, int ms, bool noise, float decay)
        {
            int rate = 22050, count = rate * ms / 1000;
            var data = new byte[44 + count * 2];
            void Str(int off, string s) { for (int i = 0; i < s.Length; i++) data[off + i] = (byte)s[i]; }
            Str(0, "RIFF"); BitConverter.GetBytes(36 + count * 2).CopyTo(data, 4);
            Str(8, "WAVE"); Str(12, "fmt "); BitConverter.GetBytes(16).CopyTo(data, 16);
            BitConverter.GetBytes((short)1).CopyTo(data, 20); BitConverter.GetBytes((short)1).CopyTo(data, 22);
            BitConverter.GetBytes(rate).CopyTo(data, 24); BitConverter.GetBytes(rate * 2).CopyTo(data, 28);
            BitConverter.GetBytes((short)2).CopyTo(data, 32); BitConverter.GetBytes((short)16).CopyTo(data, 34);
            Str(36, "data"); BitConverter.GetBytes(count * 2).CopyTo(data, 40);
            var rnd = new Random(1234);
            for (int i = 0; i < count; i++)
            {
                float t = i / (float)rate;
                float env = Math.Max(0, 1 - t / (ms / 1000f) * decay);
                float v = noise
                    ? (float)(rnd.NextDouble() * 2 - 1) * env
                    : (float)Math.Sin(2 * Math.PI * freq * t) * env;
                short s = (short)(MathHelper.Clamp(v, -1, 1) * 16000);
                BitConverter.GetBytes(s).CopyTo(data, 44 + i * 2);
            }
            return data;
        }

        private void BuildSounds()
        {
            try
            {
                _shotSound = SoundEffect.FromStream(new MemoryStream(MakeWav(110, 140, true, 1f)));
                _reloadSound = SoundEffect.FromStream(new MemoryStream(MakeWav(420, 90, false, 1f)));
                _hitSound = SoundEffect.FromStream(new MemoryStream(MakeWav(780, 70, false, 1.4f)));
            }
            catch { /* audio is optional */ }
        }

        private void BuildArena()
        {
            _solids.Clear();
            void Add(float x, float z, float w, float d, float h, int surface = 1)
                => _solids.Add(new Box { C = new Vector3(x, h / 2, z), S = new Vector3(w, h, d), Surface = surface });

            // Outer walls
            Add(0, -24, 50, 2, 4); Add(0, 24, 50, 2, 4);
            Add(-24, 0, 2, 50, 4); Add(24, 0, 2, 50, 4);
            // Buildings / rooms
            Add(-17, -17, 8, 7, 4.5f); Add(17, -17, 8, 7, 4.5f);
            Add(-17, 17, 8, 7, 4.5f); Add(17, 17, 8, 7, 4.5f);
            // Central structure with a doorway on every side (player spawns inside).
            Add(-6, -3.4f, 2, 3.2f, 3.2f); Add(-6, 3.4f, 2, 3.2f, 3.2f);
            Add(6, -3.4f, 2, 3.2f, 3.2f); Add(6, 3.4f, 2, 3.2f, 3.2f);
            Add(-3.4f, -5, 3.2f, 2, 3.2f); Add(3.4f, -5, 3.2f, 2, 3.2f);
            Add(-3.4f, 5, 3.2f, 2, 3.2f); Add(3.4f, 5, 3.2f, 2, 3.2f);
            // Cover
            Add(-12, -10, 6, 2, 1.5f, 2); Add(10, -12, 2, 7, 1.5f, 2);
            Add(-9, 11, 7, 2, 1.5f, 2); Add(13, 9, 3, 6, 1.5f, 2);
            // (no cover at 0,0 — the player spawns there)
            // Wrecked cars
            Add(-4, -15, 2.6f, 4.4f, 1.1f, 3); Add(5, -9, 2.6f, 4.4f, 1.1f, 3);
            Add(-14, 5, 2.6f, 4.4f, 1.1f, 3); Add(7, 14, 2.6f, 4.4f, 1.1f, 3);
            // Crates
            Add(2, -3, 1.5f, 1.5f, 1.5f, 2); Add(-3, 4, 1.5f, 1.5f, 1.5f, 2);
            // Centre spawn is deliberately kept clear.
            Add(14, -3, 1.5f, 1.5f, 1.5f, 2); Add(-14, -4, 1.5f, 1.5f, 1.5f, 2);
        }

        private void BuildStaticMeshes()
        {
            // Merge every static box into two buffers so the arena costs 2 draw calls.
            var wallVerts = new List<VertexPositionNormalTexture>();
            var wallIdx = new List<int>();
            var woodVerts = new List<VertexPositionNormalTexture>();
            var woodIdx = new List<int>();
            var cubeVerts = _cubeTemplate;

            foreach (var b in _solids)
            {
                var verts = b.Surface == 1 ? wallVerts : woodVerts;
                var idx = b.Surface == 1 ? wallIdx : woodIdx;
                int start = verts.Count;
                foreach (var v in cubeVerts)
                {
                    var p = v.Position;
                    verts.Add(new VertexPositionNormalTexture(
                        new Vector3(p.X * b.S.X + b.C.X, p.Y * b.S.Y + b.C.Y, p.Z * b.S.Z + b.C.Z),
                        v.Normal, v.TextureCoordinate * new Vector2(b.S.X, b.S.Z)));
                }
                foreach (var i in _cubeIndexTemplate) idx.Add(start + i);
            }
            if (wallVerts.Count > 0) SetMesh(ref _staticWalls, ref _staticWallsIdx, wallVerts, wallIdx, out _staticWallsTris);
            if (woodVerts.Count > 0) SetMesh(ref _staticWood, ref _staticWoodIdx, woodVerts, woodIdx, out _staticWoodTris);
        }

        // ---------- helpers ----------
        private bool Blocked(float x, float z)
        {
            if (x < ArenaMin.X + 1 || x > ArenaMax.X - 1 || z < ArenaMin.Z + 1 || z > ArenaMax.Z - 1) return true;
            foreach (var b in _solids)
                if (Math.Abs(x - b.C.X) < b.S.X / 2 + .35f && Math.Abs(z - b.C.Z) < b.S.Z / 2 + .35f) return true;
            return false;
        }

        private static Vector3 ToWorld(float nx, float ny) => new((nx - .5f) * 44f, 0, (ny - .5f) * 44f);
        private static (float, float) ToNet(Vector3 p) => ((p.X + 22f) / 44f, (p.Z + 22f) / 44f);
        private Vector3 EyePos => _player + new Vector3(0, Eye, 0);
        private Vector3 Forward => new((float)(Math.Sin(_yaw) * Math.Cos(_pitch)),
                                       (float)Math.Sin(_pitch),
                                       (float)(Math.Cos(_yaw) * Math.Cos(_pitch)));

        public void ApplyRemoteState(string id, float x, float y, float angle, string weapon, bool firing)
        {
            for (int i = 0; i < _remotes.Count; i++)
                if (_remotes[i].Id == id)
                {
                    var r = _remotes[i]; r.Pos = ToWorld(x, y); r.Rot = angle; r.Firing = firing;
                    _remotes[i] = r; return;
                }
            _remotes.Add(new RemoteFighter { Id = id, Pos = ToWorld(x, y), Rot = angle, Firing = firing });
        }

        public void ApplyRemoteShot(float x, float y, float angle, float damage)
        {
            var p = ToWorld(x, y);
            var dir = new Vector3((float)Math.Sin(angle), 0, (float)Math.Cos(angle));
            _bullets.Add(new Bullet { Pos = p + new Vector3(0, 1.4f, 0) + dir * 1.2f, Dir = dir, Life = 1.1f, Friendly = false });
        }

        private void HandleExit()
        {
            try { _options.OnEnd?.Invoke(_kills); } catch { }
            Current = null;
        }

        // ---------- update ----------
        protected override void Update(GameTime gameTime)
        {
            float dt = Math.Min(.05f, (float)gameTime.ElapsedGameTime.TotalSeconds);
            var kb = Keyboard.GetState();
            if (_loading)
            {
                _loadingT -= dt;
                if (_loadingT <= 0) _loading = false;
                _prevMouse = Mouse.GetState(); _prevKeys = kb;
                base.Update(gameTime); return;
            }
            if (kb.IsKeyDown(Keys.Escape) && _prevKeys.IsKeyUp(Keys.Escape)) { Exit(); return; }
            if (kb.IsKeyDown(Keys.T) && _prevKeys.IsKeyUp(Keys.T)) _chatOpen = !_chatOpen;
            if (kb.IsKeyDown(Keys.Tab)) _scoreOpen = true;
            if (_prevKeys.IsKeyUp(Keys.Tab)) _scoreOpen = false;

            var ms = Mouse.GetState();
            if (_introTimer > 0)
            {
                bool deploy = kb.IsKeyDown(Keys.Space) && _prevKeys.IsKeyUp(Keys.Space);
                _introTimer = deploy ? 0 : Math.Max(0, _introTimer - dt);
                if (_introTimer > 0)
                {
                    float p = 1f - _introTimer / Math.Max(.01f, _introDuration);
                    float angle = -.65f + p * 1.35f;
                    _cameraTarget = Vector3.Zero;
                    _cameraPos = new Vector3((float)Math.Sin(angle) * 21f, 14f - p * 5f, (float)Math.Cos(angle) * 21f);
                    _view = Matrix.CreateLookAt(_cameraPos, _cameraTarget, Vector3.Up);
                    _proj = Matrix.CreatePerspectiveFieldOfView(MathHelper.ToRadians(68),
                        GraphicsDevice.Viewport.AspectRatio, .05f, 160f);
                    _prevMouse = ms; _prevKeys = kb;
                    base.Update(gameTime); return;
                }
            }
            if (Clicked(ExitBtn, ms)) { Exit(); return; }
            if (Clicked(ChatBtn, ms)) _chatOpen = !_chatOpen;
            if (Clicked(ScoreBtn, ms)) _scoreOpen = !_scoreOpen;
            if (Clicked(TrainBtn, ms))
            {
                _botsActive = !_botsActive;
                _enemies.Clear();
                if (_botsActive) SpawnModeBots();
            }
            if (Clicked(LoadoutBtn, ms)) _loadoutOpen = !_loadoutOpen;
            if (_loadoutOpen)
            {
                for (int i = 0; i < _weapons.Length; i++)
                {
                    var row = new XnaRectangle(LoadoutPanel.X + 24, LoadoutPanel.Y + 70 + i * 58, LoadoutPanel.Width - 48, 46);
                    if (Clicked(row, ms))
                    {
                        _weaponIndex = i;
                        _mag = _weapons[i].Mag; _reserve = _weapons[i].Mag * 5;
                        _loadoutOpen = false;
                    }
                }
            }
            if (_over)
            {
                if (kb.IsKeyDown(Keys.Enter) || kb.IsKeyDown(Keys.R) || Clicked(AgainBtn, ms)) Reset();
                else if (Clicked(LobbyBtn, ms)) Exit();
                _prevMouse = ms; _prevKeys = kb;
                base.Update(gameTime); return;
            }
            int cx = GraphicsDevice.Viewport.Width / 2, cy = GraphicsDevice.Viewport.Height / 2;
            bool alt = (kb.IsKeyDown(Keys.LeftAlt) || kb.IsKeyDown(Keys.RightAlt)) &&
                       (_prevKeys.IsKeyUp(Keys.LeftAlt) && _prevKeys.IsKeyUp(Keys.RightAlt));
            if (alt)
            {
                _mouseLocked = !_mouseLocked;
                IsMouseVisible = !_mouseLocked;
                if (_mouseLocked) { Mouse.SetPosition(cx, cy); _skipMouse = true; }
            }
            if (_mouseLocked)
            {
                if (_skipMouse) _skipMouse = false;
                else
                {
                    float mx = ms.X - cx, my = ms.Y - cy;
                    if (Math.Abs(mx) < 200 && Math.Abs(my) < 200)
                    {
                        _yaw -= mx * .0032f;
                        _pitch = MathHelper.Clamp(_pitch - my * .0032f, -.9f, .9f);
                    }
                }
                Mouse.SetPosition(cx, cy);
            }

            float spd = (kb.IsKeyDown(Keys.LeftShift) ? 8.5f : 5.6f) * dt;
            var flat = new Vector3((float)Math.Sin(_yaw), 0, (float)Math.Cos(_yaw));
            var right = new Vector3(flat.Z, 0, -flat.X);
            float mf = 0, mr = 0;
            if (kb.IsKeyDown(Keys.W)) mf += 1;
            if (kb.IsKeyDown(Keys.S)) mf -= 1;
            if (kb.IsKeyDown(Keys.D)) mr += 1;
            if (kb.IsKeyDown(Keys.A)) mr -= 1;
            if (mf != 0 || mr != 0)
            {
                var move = flat * mf + right * mr;
                move.Normalize();
                float nx = _player.X + move.X * spd, nz = _player.Z + move.Z * spd;
                if (!Blocked(nx, _player.Z)) _player.X = nx;
                if (!Blocked(_player.X, nz)) _player.Z = nz;
                _walkT += dt * (kb.IsKeyDown(Keys.LeftShift) ? 14 : 9);
            }
            _bob = mf != 0 || mr != 0 ? (float)Math.Sin(_walkT) * .035f : MathHelper.Lerp(_bob, 0, .12f);

            // Aim down sights
            bool ads = ms.RightButton == ButtonState.Pressed;
            _ads = MathHelper.Lerp(_ads, ads ? 1 : 0, .18f);
            UpdateCamera();

            if (_fireCd > 0) _fireCd -= dt;
            if (_reloadT > 0)
            {
                _reloadT -= dt;
                if (_reloadT <= 0) { int add = Math.Min(_weapons[_weaponIndex].Mag - _mag, _reserve); _mag += add; _reserve -= add; }
            }
            if (kb.IsKeyDown(Keys.R) && _prevKeys.IsKeyUp(Keys.R) && _mag < _weapons[_weaponIndex].Mag && _reserve > 0)
            {
                _reloadT = 1.35f; _reloadSound?.Play(.5f, 0, 0);
            }
            bool firing = _mouseLocked && ms.LeftButton == ButtonState.Pressed;
            if (firing && _fireCd <= 0 && _reloadT <= 0)
            {
                if (_mag <= 0) { _reloadT = 1.35f; _reloadSound?.Play(.5f, 0, 0); }
                else
                {
                    _mag--; _shotsFired++; _fireCd = _weapons[_weaponIndex].Fire;
                    _recoil = Math.Min(.55f, _recoil + .22f);
                    _muzzleFlash = .06f;
                    _shotSound?.Play(.28f, 0, 0);
                    FireHitscan();
                    var (nx, ny) = ToNet(_player);
                    _options.OnShot?.Invoke(nx, ny, _yaw, _weapons[_weaponIndex].Damage);
                }
            }
            _recoil = MathHelper.Lerp(_recoil, 0, .14f);
            _muzzleFlash = Math.Max(0, _muzzleFlash - dt);
            _hurtFlash = Math.Max(0, _hurtFlash - dt * 1.6f);
            _hitFlash = Math.Max(0, _hitFlash - dt * 2.4f);
            _feedT = Math.Max(0, _feedT - dt);

            // Online state relay
            _stateT -= dt;
            if (_stateT <= 0)
            {
                _stateT = .1f;
                var (nx, ny) = ToNet(_player);
                _options.OnState?.Invoke(nx, ny, _yaw, _weapons[_weaponIndex].Name, firing);
            }
            _prevMouse = ms;
            _prevKeys = kb;

            UpdateBullets(dt);
            UpdateEnemies(dt);
            UpdateParticles(dt);

            UpdateCamera();
            base.Update(gameTime);
        }

        private void UpdateCamera()
        {
            var flatForward = new Vector3((float)Math.Sin(_yaw), 0, (float)Math.Cos(_yaw));
            var right = new Vector3(flatForward.Z, 0, -flatForward.X);
            _cameraTarget = _player + new Vector3(0, 1.35f, 0) + flatForward * 3.4f + Vector3.Up * ((float)Math.Sin(_pitch) * 2.6f);
            _cameraPos = _player + Vector3.Up * (2.45f + _ads * .08f) - flatForward * (6.2f - _ads * 1.65f) + right * (.72f - _ads * .32f);
            _aimForward = Vector3.Normalize(_cameraTarget - _cameraPos);
            _view = Matrix.CreateLookAt(_cameraPos, _cameraTarget, Vector3.Up);
            _proj = Matrix.CreatePerspectiveFieldOfView(MathHelper.ToRadians(72 - _ads * 12),
                GraphicsDevice.Viewport.AspectRatio, .05f, 160f);
        }

        private void FireHitscan()
        {
            // Fire along the center of the over-shoulder camera, matching the reticle.
            var origin = _cameraPos;
            var dir = _aimForward;
            float best = 40f;
            for (float t = .5f; t < best; t += .35f)
            {
                var p = origin + dir * t;
                if (p.Y < 0 || Blocked(p.X, p.Z)) { best = t; break; }
            }
            int hit = -1;
            for (int i = 0; i < _enemies.Count; i++)
            {
                var e = _enemies[i];
                var target = e.Pos + new Vector3(0, 1.2f, 0);
                var to = target - origin;
                float along = Vector3.Dot(to, dir);
                if (along <= 0 || along > best) continue;
                float dist = Vector3.Distance(origin + dir * along, target);
                if (dist < .85f) { best = along; hit = i; }
            }
            if (hit >= 0)
            {
                var e = _enemies[hit];
                e.Hp -= _weapons[_weaponIndex].Damage; _hitFlash = .12f; _hitSound?.Play(.35f, 0, 0);
                Sparks(e.Pos + new Vector3(0, 1.2f, 0), new Color(255, 70, 85), 8);
                if (e.Hp <= 0) { e.Dead = true; _kills++; _feedText = "KILL  +100"; _feedT = 2f; }
                _enemies[hit] = e;
            }
            else
            {
                // Impact against level geometry.
                for (float t = .5f; t < best; t += .35f)
                {
                    var p = origin + dir * t;
                    if (p.Y < 0 || Blocked(p.X, p.Z))
                    {
                        Sparks(p, new Color(220, 200, 160), 5); break;
                    }
                }
            }
            _bullets.Add(new Bullet { Pos = origin + dir * .8f, Dir = dir, Life = .12f, Friendly = true });
        }

        private void Sparks(Vector3 p, Color c, int n)
        {
            if (_particles.Count > 16) return;
            for (int i = 0; i < n; i++)
                _particles.Add(new Particle
                {
                    Pos = p,
                    Vel = new Vector3((float)(Random.Shared.NextDouble() - .5) * 5,
                                      (float)Random.Shared.NextDouble() * 4,
                                      (float)(Random.Shared.NextDouble() - .5) * 5),
                    Life = .35f + (float)Random.Shared.NextDouble() * .25f,
                    Color = c, Size = .05f + (float)Random.Shared.NextDouble() * .06f
                });
        }

        private void UpdateBullets(float dt)
        {
            var next = new List<Bullet>();
            foreach (var b in _bullets.ToArray())
            {
                var shot = b;
                shot.Pos += shot.Dir * (shot.Friendly ? 60f : 22f) * dt; shot.Life -= dt;
                if (!shot.Friendly)
                {
                    if (Vector3.Distance(shot.Pos, _player + new Vector3(0, 1.15f, 0)) < .72f)
                    {
                        _hp = Math.Max(0, _hp - 7);
                        _hurtFlash = .38f;
                        if (_hp <= 0) _over = true;
                        continue;
                    }
                    if (Blocked(shot.Pos.X, shot.Pos.Z))
                    {
                        Sparks(shot.Pos, new Color(255, 104, 117), 3);
                        continue;
                    }
                }
                if (shot.Life > 0) next.Add(shot);
            }
            _bullets = next;
        }

        private void UpdateEnemies(float dt)
        {
            for (int i = 0; i < _enemies.Count; i++)
            {
                var e = _enemies[i];
                var to = new Vector3(_player.X - e.Pos.X, 0, _player.Z - e.Pos.Z);
                float d = to.Length();
                if (to.LengthSquared() > .01f)
                {
                    to.Normalize();
                    float approach = d > 9f ? 1f : (d < 5.5f ? -.5f : .12f);
                    float nx = e.Pos.X + to.X * e.Speed * approach * dt, nz = e.Pos.Z + to.Z * e.Speed * approach * dt;
                    if (!Blocked(nx, e.Pos.Z)) e.Pos.X = nx;
                    if (!Blocked(e.Pos.X, nz)) e.Pos.Z = nz;
                    e.Rot = (float)Math.Atan2(to.X, to.Z);
                    if (d > 5.5f) e.Walk += dt * 9;
                }
                if (e.Cd > 0) e.Cd -= dt;
                if (d < 1.7f && d > .1f && e.Cd <= 0)
                {
                    _hp = Math.Max(0, _hp - 14); e.Cd = .9f; _hurtFlash = .55f;
                    if (_hp <= 0) _over = true;
                }
                else if (d < 25f && d > 1.7f && e.Cd <= 0 && HasLineOfSight(e.Pos, _player))
                {
                    var shotFrom = e.Pos + new Vector3(0, 1.22f, 0);
                    var target = _player + new Vector3(0, 1.15f, 0);
                    var shotDir = Vector3.Normalize(target - shotFrom);
                    _bullets.Add(new Bullet { Pos = shotFrom + shotDir * .8f, Dir = shotDir, Life = 1.1f, Friendly = false });
                    e.Cd = .95f + (float)Random.Shared.NextDouble() * .45f;
                }
                _enemies[i] = e;
            }
            _enemies.RemoveAll(e => e.Dead);
            if (_botsActive && _enemies.Count == 0 && !_over && _botCount > 0)
            {
                _over = true; _feedText = "VICTORY  /  ARENA CLEARED"; _feedT = 3f;
            }
        }

        private bool HasLineOfSight(Vector3 from, Vector3 to)
        {
            var delta = new Vector3(to.X - from.X, 0, to.Z - from.Z);
            float length = delta.Length();
            if (length <= .1f) return true;
            delta /= length;
            for (float t = .7f; t < length - .7f; t += .7f)
            {
                var p = from + delta * t;
                if (Blocked(p.X, p.Z)) return false;
            }
            return true;
        }

        private void UpdateParticles(float dt)
        {
            for (int i = _particles.Count - 1; i >= 0; i--)
            {
                var p = _particles[i];
                p.Life -= dt; p.Pos += p.Vel * dt; p.Vel.Y -= 12 * dt;
                if (p.Life <= 0) _particles.RemoveAt(i); else _particles[i] = p;
            }
        }

        private void SpawnEnemy()
        {
            float x = 16, z = 16;
            for (int attempt = 0; attempt < 60; attempt++)
            {
                float a = (float)(Random.Shared.NextDouble() * Math.PI * 2), r = 13 + (float)Random.Shared.NextDouble() * 8;
                x = (float)Math.Cos(a) * r; z = (float)Math.Sin(a) * r;
                if (!Blocked(x, z) && Vector2.Distance(new Vector2(x, z), new Vector2(_player.X, _player.Z)) > 8) break;
            }
            _enemies.Add(new Fighter
            {
                Pos = new Vector3(x, 0, z),
                Hp = 60, Speed = 2.8f + (float)Random.Shared.NextDouble() * 1.6f
            });
        }

        private void SpawnModeBots()
        {
            _botCount = _options.Mode switch
            {
                "1v1" => 1,
                "2v2" => 3,
                "squad" or "SquadBattle" => 7,
                "royale" or "DeadRoyale" => 20,
                _ => Math.Clamp(_options.TeamSize, 1, 4)
            };
            if (!_botsActive) return;
            for (int i = 0; i < _botCount; i++) SpawnEnemy();
        }

        private void Reset()
        {
            _hp = 100; _kills = 0; _mag = _weapons[_weaponIndex].Mag; _reserve = _mag * 5; _over = false;
            _player = Vector3.Zero; _yaw = 0; _pitch = 0; _recoil = 0;
            _enemies.Clear(); _bullets.Clear(); _particles.Clear();
            _introTimer = IsRoyale ? _introDuration : 0;
            SpawnModeBots();
            UpdateCamera();
        }

        // ---------- drawing ----------
        private void DrawMesh(VertexBuffer vb, IndexBuffer ib, int tris, Matrix world, Texture2D? tex, Color tint)
        {
            _effect.World = world;
            _effect.Texture = tex;
            _effect.TextureEnabled = tex != null;
            _effect.DiffuseColor = tint.ToVector3();
            foreach (var pass in _effect.CurrentTechnique.Passes)
            {
                pass.Apply();
                GraphicsDevice.SetVertexBuffer(vb);
                GraphicsDevice.Indices = ib;
                GraphicsDevice.DrawIndexedPrimitives(PrimitiveType.TriangleList, 0, 0, tris);
            }
        }
        private void DrawBox(Vector3 c, Vector3 s, Texture2D tex, Color tint, float rot = 0)
            => DrawMesh(_cube, _cubeIdx, _cubeTris,
                Matrix.CreateRotationY(rot) * Matrix.CreateScale(s) * Matrix.CreateTranslation(c), tex, tint);
        private void DrawObj(ObjMesh mesh, Matrix world, Texture2D? tex, Color tint)
        {
            if (mesh == null) return;
            _effect.World = world;
            _effect.Texture = tex;
            _effect.TextureEnabled = tex != null;
            _effect.DiffuseColor = tint.ToVector3();
            foreach (var pass in _effect.CurrentTechnique.Passes)
            {
                pass.Apply();
                GraphicsDevice.SetVertexBuffer(mesh.Vertices);
                GraphicsDevice.Indices = mesh.Indices;
                GraphicsDevice.DrawIndexedPrimitives(PrimitiveType.TriangleList, 0, 0, mesh.TriangleCount);
            }
        }
        private void DrawSphere(Vector3 c, float scale, Color tint)
            => DrawMesh(_sphere, _sphereIdx, _sphereTris,
                Matrix.CreateScale(scale) * Matrix.CreateTranslation(c), null, tint);

        private void DrawPerson(Vector3 p, float rot, Color body, Color accent, float walk, bool localPlayer = false)
        {
            var yaw = Matrix.CreateRotationY(rot);
            Vector3 At(float x, float y, float z) => Vector3.Transform(new Vector3(x, y, z), yaw) + p;
            float step = (float)Math.Sin(walk) * .11f;
            float kick = localPlayer ? _recoil * .07f : 0;
            Color armor = new(28, 23, 45), metal = new(72, 69, 89);
            Color visor = localPlayer ? new Color(77, 215, 255) : new Color(255, 176, 112);

            DrawBox(At(0, .08f, 0), new Vector3(.78f, .10f, .70f), _crateTex, new Color(4, 5, 10), rot);
            DrawBox(At(-.16f, .15f + step, .08f), new Vector3(.30f, .25f, .43f), _crateTex, armor, rot);
            DrawBox(At(.16f, .15f - step, .08f), new Vector3(.30f, .25f, .43f), _crateTex, armor, rot);
            DrawBox(At(-.16f, .55f + step, -.01f), new Vector3(.23f, .65f, .29f), _wallTex, body, rot);
            DrawBox(At(.16f, .55f - step, -.01f), new Vector3(.23f, .65f, .29f), _wallTex, body, rot);
            DrawBox(At(0, .91f, -.02f), new Vector3(.62f, .18f, .40f), _crateTex, armor, rot);
            DrawBox(At(0, .92f, .225f), new Vector3(.42f, .10f, .08f), _wallTex, accent, rot);
            DrawBox(At(0, 1.30f, -.26f), new Vector3(.48f, .69f, .26f), _crateTex, armor, rot);
            DrawBox(At(0, 1.31f, .00f), new Vector3(.65f, .76f, .43f), _wallTex, body, rot);
            DrawBox(At(0, 1.34f, .231f), new Vector3(.48f, .50f, .08f), _crateTex, accent, rot);
            DrawBox(At(0, 1.10f, .285f), new Vector3(.46f, .10f, .075f), _wallTex, armor, rot);
            DrawBox(At(-.17f, 1.35f, .285f), new Vector3(.10f, .22f, .05f), _wallTex, visor, rot);
            DrawBox(At(.17f, 1.35f, .285f), new Vector3(.10f, .22f, .05f), _wallTex, visor, rot);
            DrawBox(At(-.43f, 1.52f, .00f), new Vector3(.31f, .30f, .34f), _crateTex, accent, rot);
            DrawBox(At(.43f, 1.52f, .00f), new Vector3(.31f, .30f, .34f), _crateTex, accent, rot);
            DrawBox(At(-.45f, 1.25f, .04f), new Vector3(.21f, .43f, .25f), _wallTex, body, rot);
            DrawBox(At(.45f, 1.26f, .10f), new Vector3(.21f, .40f, .24f), _wallTex, body, rot);
            DrawSphere(At(-.45f, 1.00f, .13f), .13f, armor);
            DrawSphere(At(.45f, 1.06f, .20f), .13f, armor);
            DrawSphere(At(0, 1.84f, .00f), .235f, new Color(168, 128, 108));
            DrawSphere(At(0, 1.91f, -.015f), .27f, armor);
            DrawBox(At(0, 1.80f, .236f), new Vector3(.33f, .10f, .045f), _wallTex, visor, rot);
            DrawBox(At(0, 2.06f, -.005f), new Vector3(.43f, .12f, .38f), _crateTex, accent, rot);
            DrawBox(At(-.31f, 1.84f, .02f), new Vector3(.07f, .20f, .30f), _wallTex, metal, rot);
            DrawBox(At(.31f, 1.84f, .02f), new Vector3(.07f, .20f, .30f), _wallTex, metal, rot);

            float gunY = 1.20f + kick;
            if (localPlayer && _weaponIndex < _gunModels.Length && _gunModels[_weaponIndex] != null)
            {
                var gunWorld = Matrix.CreateScale(1.15f) *
                               Matrix.CreateRotationY(rot - MathHelper.PiOver2) *
                               Matrix.CreateTranslation(At(.48f, gunY, .55f));
                DrawObj(_gunModels[_weaponIndex], gunWorld, _weaponTex, _weaponSkinTint);
            }
            else
            {
                DrawBox(At(.48f, gunY, .38f), new Vector3(.15f, .16f, .86f), _crateTex, _weaponSkinTint, rot);
                DrawBox(At(.48f, gunY + .02f, .87f), new Vector3(.07f, .07f, .55f), _wallTex, metal, rot);
                DrawBox(At(.48f, gunY - .15f, .45f), new Vector3(.13f, .28f, .18f), _crateTex, armor, rot);
                DrawBox(At(.48f, gunY + .14f, .31f), new Vector3(.11f, .09f, .25f), _wallTex, accent, rot);
            }
            if (localPlayer && _muzzleFlash > 0) DrawSphere(At(.48f, gunY, 1.18f), .15f, new Color(255, 224, 120));
        }
        private void RefreshHud(bool force = false)
        {
            string s = $"HP {_hp:0}     AMMO {_mag} / {_reserve}     KILLS {_kills}     WASD MOVE   SHIFT SPRINT   RMB AIM   R RELOAD   ALT UNLOCK   ESC EXIT";
            if (!force && s == _hudText) return;
            _hudText = s;
            using var bmp = new System.Drawing.Bitmap(1280, 36);
            using var gr = System.Drawing.Graphics.FromImage(bmp);
            gr.Clear(System.Drawing.Color.Transparent);
            using var font = new System.Drawing.Font("Arial Narrow", 18f, System.Drawing.FontStyle.Bold);
            using var brush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(236, 232, 225));
            gr.DrawString(s, font, brush, 20, 5);
            using var ms = new MemoryStream();
            bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
            ms.Position = 0;
            var old = _hudTex;
            _hudTex = Texture2D.FromStream(GraphicsDevice, ms);
            old?.Dispose();
        }

        private Texture2D TextTex(string text, int size, Color color, bool bold = true)
        {
            string key = text + "|" + size + "|" + (bold ? "b" : "r") + "|" + color.A + color.R + color.G + color.B;
            if (_texts.TryGetValue(key, out var found)) return found;
            int w = Math.Max(16, text.Length * (size + 2) + 16);
            using var bmp = new System.Drawing.Bitmap(w, size + 16);
            using var gr = System.Drawing.Graphics.FromImage(bmp);
            gr.Clear(System.Drawing.Color.Transparent);
            using var font = new System.Drawing.Font("Arial Narrow", size, bold ? System.Drawing.FontStyle.Bold : System.Drawing.FontStyle.Regular);
            using var brush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(color.A, color.R, color.G, color.B));
            gr.DrawString(text, font, brush, 8, 4);
            using var ms = new MemoryStream();
            bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
            ms.Position = 0;
            var tex = Texture2D.FromStream(GraphicsDevice, ms);
            _texts[key] = tex;
            return tex;
        }

        private bool Clicked(XnaRectangle r, MouseState ms)
            => ms.LeftButton == ButtonState.Pressed && _prevMouse.LeftButton == ButtonState.Released &&
               ms.X >= r.X && ms.X < r.Right && ms.Y >= r.Y && ms.Y < r.Bottom;

        private void DrawButton(string text, XnaRectangle r, MouseState ms, Color accent)
        {
            bool hover = ms.X >= r.X && ms.X < r.Right && ms.Y >= r.Y && ms.Y < r.Bottom;
            var bg = hover ? new Color((int)accent.R, (int)accent.G, (int)accent.B, 235) : new Color(12, 20, 29, 215);
            _batch.Draw(_pixel, r, bg);
            _batch.Draw(_pixel, new XnaRectangle(r.X, r.Y, r.Width, 2), accent);
            _batch.Draw(_pixel, new XnaRectangle(r.X, r.Bottom - 2, r.Width, 2), accent);
            _batch.Draw(_pixel, new XnaRectangle(r.X, r.Y, 2, r.Height), accent);
            _batch.Draw(_pixel, new XnaRectangle(r.Right - 2, r.Y, 2, r.Height), accent);
            var t = TextTex(text, 13, hover ? new Color(9, 15, 22) : new Color(236, 232, 225));
            _batch.Draw(t, new Vector2(r.X + (r.Width - t.Width) / 2, r.Y + (r.Height - t.Height) / 2), Color.White);
        }

        protected override void LoadContent()
        {
            // Procedural meshes have mixed winding; drawing both faces keeps models solid.
            GraphicsDevice.RasterizerState = RasterizerState.CullNone;
            _batch = new SpriteBatch(GraphicsDevice);
            try
            {
                string baseDir = System.AppContext.BaseDirectory;
                _gunModels = _weapons.Select(w => ObjMesh.Load(GraphicsDevice,
                    System.IO.Path.Combine(baseDir, "Assets", "Guns", "Models", w.Model), .85f)).ToArray();
                _characterModel = ObjMesh.Load(GraphicsDevice,
                    System.IO.Path.Combine(baseDir, "Assets", "Models", "character.obj"), 2.2f, true);
                string texPath = System.IO.Path.Combine(baseDir, "Assets", "Guns", "Models", "Default.png");
                if (System.IO.File.Exists(texPath))
                {
                    using var fs = System.IO.File.OpenRead(texPath);
                    _weaponTex = Texture2D.FromStream(GraphicsDevice, fs);
                }
                string mapPath = System.IO.Path.Combine(baseDir, "Assets", "Models", "Map", "map.obj");
                if (System.IO.File.Exists(mapPath))
                    _mapModel = ObjMesh.Load(GraphicsDevice, mapPath);
            }
            catch (System.Exception ex)
            {
                System.Diagnostics.Debug.WriteLine("OBJ load failed: " + ex.Message);
                _gunModels = System.Array.Empty<ObjMesh>();
                _characterModel = null;
            }
            _effect = new BasicEffect(GraphicsDevice)
            {
                LightingEnabled = true,
                VertexColorEnabled = false,
                AmbientLightColor = new Vector3(.82f, .85f, .92f),
                DiffuseColor = Vector3.One,
                SpecularColor = new Vector3(.18f),
                SpecularPower = 32f,
                FogEnabled = true,
                FogColor = new Color(15, 25, 35).ToVector3(),
                FogStart = 24f,
                FogEnd = 70f
            };
            _effect.DirectionalLight0.Enabled = true;
            _effect.DirectionalLight0.Direction = new Vector3(-.4f, -1f, -.3f);
            _effect.DirectionalLight0.DiffuseColor = new Vector3(1f, 1f, 1f);
            _effect.DirectionalLight1.Enabled = false;
            _effect.DirectionalLight1.Direction = new Vector3(.6f, -.7f, .5f);
            _effect.DirectionalLight1.DiffuseColor = new Vector3(.55f, .6f, .72f);
            base.LoadContent();
        }

        protected override void Draw(GameTime gameTime)
        {
            GraphicsDevice.Clear(new Color(15, 25, 35));
            _effect.View = _view; _effect.Projection = _proj;
            _effect.TextureEnabled = true;

            // Ground
            DrawMesh(_plane, _planeIdx, _planeTris,
                Matrix.CreateScale(80, 1, 80) * Matrix.CreateTranslation(0, 0, 0), _floorTex, Color.White);

            // Level geometry — external OBJ map when present, merged procedural boxes otherwise.
            if (_mapModel != null)
            {
                DrawObj(_mapModel, Matrix.Identity, _wallTex, Color.White);
            }
            else
            {
                if (_staticWalls != null)
                    DrawMesh(_staticWalls, _staticWallsIdx, _staticWallsTris, Matrix.Identity, _wallTex, Color.White);
                if (_staticWood != null)
                    DrawMesh(_staticWood, _staticWoodIdx, _staticWoodTris, Matrix.Identity, _crateTex, Color.White);
            }

            // Fighters and remotes
            foreach (var e in _enemies)
                DrawPerson(e.Pos, e.Rot, new Color(255, 70, 85), new Color(120, 18, 30), e.Walk);
            foreach (var r in _remotes)
                DrawPerson(r.Pos, r.Rot, new Color(77, 201, 240), new Color(30, 120, 160), 0);
            if (_introTimer <= 0)
                DrawPerson(_player, _yaw, new Color(92, 52, 151), new Color(197, 143, 255), _walkT, true);

            // Tracers, particles and muzzle light
            foreach (var b in _bullets)
                DrawSphere(b.Pos, b.Friendly ? .11f : .09f, b.Friendly ? new Color(255, 220, 120) : new Color(255, 78, 105));
            foreach (var p in _particles) DrawSphere(p.Pos, p.Size, p.Color);

            DrawHud();
            base.Draw(gameTime);
        }

        // First-person weapon model, rendered with its own near projection after clearing depth.
        private void DrawViewmodel()
        {
            GraphicsDevice.Clear(ClearOptions.DepthBuffer, Color.Black, 1f, 0);
            var savedLight = _effect.LightingEnabled;
            _effect.LightingEnabled = false;
            var eye = EyePos;
            var look = eye + Forward;
            var vmView = Matrix.Identity;
            var vmProj = Matrix.CreatePerspectiveFieldOfView(MathHelper.ToRadians(58),
                GraphicsDevice.Viewport.AspectRatio, .01f, 12f);
            _effect.View = vmView; _effect.Projection = vmProj;
            _effect.FogEnabled = false;

            float kick = _recoil * .35f;
            float sway = _bob;
            var basePos = new Vector3(.38f - _ads * .22f, -.32f + _ads * .14f - sway, -1.35f + kick * .25f);
            var rotY = new Vector3(-.12f - kick * .25f, .14f - _ads * .06f, -.05f - _ads * .03f);
            var world = Matrix.CreateFromYawPitchRoll(rotY.Y, rotY.X, rotY.Z) *
                        Matrix.CreateTranslation(basePos);
            var weapon = _weapons[_weaponIndex];
            if (_weaponIndex < _gunModels.Length && _gunModels[_weaponIndex] != null)
            {
                var vmWorld = Matrix.CreateFromYawPitchRoll(MathHelper.ToRadians(62f), MathHelper.ToRadians(-12f), MathHelper.ToRadians(-6f)) *
                              Matrix.CreateTranslation(.28f - _ads * .20f, -.32f + _ads * .12f, -.9f + _recoil * .18f);
                DrawObj(_gunModels[_weaponIndex], vmWorld, _weaponTex, Color.White);
            }
            if (_reloadT > 0)
            {
                float t = 1f - _reloadT / 1.35f;
                float drop = (float)Math.Sin(t * Math.PI) * .35f;
                var rw = world * Matrix.CreateTranslation(0, -drop, 0) * Matrix.CreateRotationZ(t * .9f);
                DrawMesh(_cube, _cubeIdx, _cubeTris, rw * Matrix.CreateScale(.1f, .12f, .22f), _crateTex, new Color(245, 197, 66));
            }
            if (_muzzleFlash > 0)
                DrawSphere(new Vector3(0, .02f, -1.6f), .16f, new Color(255, 220, 120));

            _effect.LightingEnabled = savedLight;
            _effect.FogEnabled = true;
        }

        private void DrawHud()
        {
            var ms = Mouse.GetState();
            var red = new Color(155, 89, 255);
            var redHi = new Color(197, 143, 255);
            _batch.Begin();

            _batch.Draw(_pixel, new XnaRectangle(0, 18, W, 48), new Color(9, 7, 18, 222));
            _batch.Draw(_pixel, new XnaRectangle(0, 18, W, 2), red);
            var title = TextTex(ModeTitle, 18, Color.White);
            _batch.Draw(title, new Vector2(22, 22), Color.White);
            var matchInfo = TextTex($"{_enemies.Count + 1:00} ALIVE  /  {_kills:00} ELIMS", 12, redHi);
            _batch.Draw(matchInfo, new Vector2(24, 43), Color.White);
            DrawButton("ESC  EXIT", ExitBtn, ms, red);
            DrawButton("T  CHAT", ChatBtn, ms, new Color(77, 201, 240));
            DrawButton("TAB  SCORE", ScoreBtn, ms, new Color(245, 197, 66));
            DrawButton(_botsActive ? "BOTS: ON" : "BOTS: OFF", TrainBtn, ms,
                _botsActive ? new Color(61, 220, 151) : new Color(136, 151, 159));
            DrawButton("ARSENAL", LoadoutBtn, ms, red);

            if (_loading)
            {
                _batch.Draw(_pixel, new XnaRectangle(0, 0, W, H), new Color(9, 15, 22, 245));
                var lt = TextTex("LOADING ARENA", 42, red);
                _batch.Draw(lt, new Vector2(W / 2 - lt.Width / 2, 300), Color.White);
                float p = 1f - MathHelper.Clamp(_loadingT / 1.8f, 0, 1);
                _batch.Draw(_pixel, new XnaRectangle(W / 2 - 250, 370, 500, 8), new Color(50, 60, 72));
                _batch.Draw(_pixel, new XnaRectangle(W / 2 - 250, 370, (int)(500 * p), 8), red);
                _batch.End(); return;
            }

            if (_introTimer > 0)
            {
                float progress = 1f - MathHelper.Clamp(_introTimer / Math.Max(.01f, _introDuration), 0, 1);
                _batch.Draw(_pixel, new XnaRectangle(0, 0, W, H), new Color(5, 4, 12, 72));
                _batch.Draw(_pixel, new XnaRectangle(0, 0, W, 86), new Color(5, 4, 12, 238));
                _batch.Draw(_pixel, new XnaRectangle(0, H - 104, W, 104), new Color(5, 4, 12, 238));
                _batch.Draw(_pixel, new XnaRectangle(0, 84, W, 2), red);
                _batch.Draw(_pixel, new XnaRectangle(0, H - 104, W, 2), red);
                var chapter = TextTex("DEADZONE  /  DROP SEQUENCE", 14, redHi);
                _batch.Draw(chapter, new Vector2(36, 20), Color.White);
                var mode = TextTex("DEAD ROYALE", 42, Color.White);
                _batch.Draw(mode, new Vector2(34, 40), Color.White);
                var deploy = TextTex("PRESS SPACE TO DEPLOY", 18, Color.White);
                _batch.Draw(deploy, new Vector2(36, H - 74), Color.White);
                var seconds = TextTex($"AUTO DEPLOY  {Math.Ceiling(_introTimer):0}", 15, redHi);
                _batch.Draw(seconds, new Vector2(W - seconds.Width - 36, H - 70), Color.White);
                _batch.Draw(_pixel, new XnaRectangle(36, H - 34, W - 72, 4), new Color(255, 255, 255, 40));
                _batch.Draw(_pixel, new XnaRectangle(36, H - 34, (int)((W - 72) * progress), 4), red);
                _batch.End(); return;
            }

            int cx = GraphicsDevice.Viewport.Width / 2, cy = GraphicsDevice.Viewport.Height / 2;
            int gap = 6 + (int)(_ads * 4 + _recoil * 10), len = 12, w = 2;
            Color rc = _hitFlash > 0 ? red : new Color(236, 232, 225, 235);
            _batch.Draw(_pixel, new XnaRectangle(cx - gap - len, cy - w / 2, len, w), rc);
            _batch.Draw(_pixel, new XnaRectangle(cx + gap, cy - w / 2, len, w), rc);
            _batch.Draw(_pixel, new XnaRectangle(cx - w / 2, cy - gap - len, w, len), rc);
            _batch.Draw(_pixel, new XnaRectangle(cx - w / 2, cy + gap, w, len), rc);
            _batch.Draw(_pixel, new XnaRectangle(cx - 1, cy - 1, 3, 3), rc);
            if (_hitFlash > 0)
            {
                _batch.Draw(_pixel, new XnaRectangle(cx - 12, cy - 12, 24, 2), red);
                _batch.Draw(_pixel, new XnaRectangle(cx - 12, cy + 10, 24, 2), red);
                _batch.Draw(_pixel, new XnaRectangle(cx - 12, cy - 12, 2, 24), red);
                _batch.Draw(_pixel, new XnaRectangle(cx + 10, cy - 12, 2, 24), red);
            }

            _batch.Draw(_pixel, new XnaRectangle(20, H - 86, 320, 56), new Color(9, 7, 18, 220));
            _batch.Draw(_pixel, new XnaRectangle(20, H - 86, 320, 2), red);
            var hpTex = TextTex($"HP  {_hp:0}", 20, Color.White);
            _batch.Draw(hpTex, new Vector2(34, H - 76), Color.White);
            _batch.Draw(_pixel, new XnaRectangle(128, H - 66, 194, 10), new Color(60, 52, 75));
            _batch.Draw(_pixel, new XnaRectangle(128, H - 66, (int)(194 * _hp / 100f), 10), red);
            var weaponName = TextTex(_weapons[_weaponIndex].Name, 13, redHi);
            _batch.Draw(weaponName, new Vector2(W - 214, H - 105), Color.White);
            var ammo = TextTex($"{_mag:00}  /  {_reserve:00}", 25, Color.White);
            _batch.Draw(ammo, new Vector2(W - 214, H - 80), Color.White);

            if (_feedT > 0)
            {
                var feed = TextTex(_feedText, 18, new Color(245, 197, 66));
                _batch.Draw(feed, new Vector2(cx - feed.Width / 2, cy + 60), Color.White);
            }
            if (_hurtFlash > 0)
                _batch.Draw(_pixel, new XnaRectangle(0, 0, W, H), new Color(255, 40, 55, (int)(_hurtFlash * 90)));

            if (_chatOpen)
            {
                _batch.Draw(_pixel, new XnaRectangle(20, 470, 420, 150), new Color(9, 15, 22, 220));
                _batch.Draw(_pixel, new XnaRectangle(20, 470, 420, 2), new Color(77, 201, 240));
                _batch.Draw(TextTex("CHAT  -  press T to close", 15, new Color(136, 151, 159)), new Vector2(36, 484), Color.White);
            }
            if (_scoreOpen)
            {
                _batch.Draw(_pixel, new XnaRectangle(W / 2 - 280, 120, 560, 300), new Color(9, 15, 22, 230));
                _batch.Draw(_pixel, new XnaRectangle(W / 2 - 280, 120, 560, 3), red);
                _batch.Draw(TextTex("MATCH DETAILS", 24, red), new Vector2(W / 2 - 260, 140), Color.White);
                _batch.Draw(TextTex($"PLAYER     KILLS {_kills}     HP {_hp:0}", 17, Color.White), new Vector2(W / 2 - 260, 190), Color.White);
            }

            if (_over)
            {
                _batch.Draw(_pixel, new XnaRectangle(0, 0, W, H), new Color(9, 15, 22, 205));
                var resultTitle = _hp > 0 && _enemies.Count == 0 ? "VICTORY" : "MATCH OVER";
                var over = TextTex(resultTitle, 48, red);
                _batch.Draw(over, new Vector2(W / 2 - over.Width / 2, 280), Color.White);
                var stats = TextTex($"KILLS  {_kills}     SHOTS  {_shotsFired}", 20, Color.White);
                _batch.Draw(stats, new Vector2(W / 2 - stats.Width / 2, 344), Color.White);
                DrawButton("PLAY AGAIN", AgainBtn, ms, red);
                DrawButton("QUIT TO LOBBY", LobbyBtn, ms, new Color(136, 151, 159));
            }

            // Minimap
            var mm = new XnaRectangle(20, H - 230, 190, 140);
            _batch.Draw(_pixel, mm, new Color(9, 15, 22, 205));
            _batch.Draw(_pixel, new XnaRectangle(mm.X, mm.Y, mm.Width, 2), red);
            _batch.Draw(TextTex(ModeTitle, 12, new Color(197, 143, 255)), new Vector2(mm.X + 8, mm.Y + 6), Color.White);
            foreach (var b in _solids)
            {
                float mx = mm.X + 8 + (b.C.X + 22) / 44f * (mm.Width - 16);
                float my = mm.Y + 24 + (b.C.Z + 22) / 44f * (mm.Height - 32);
                _batch.Draw(_pixel, new XnaRectangle((int)mx, (int)my, Math.Max(2, (int)(b.S.X / 44f * mm.Width)), Math.Max(2, (int)(b.S.Z / 44f * mm.Height))), new Color(90, 105, 125, 180));
            }
            foreach (var e in _enemies)
            {
                float mx = mm.X + 8 + (e.Pos.X + 22) / 44f * (mm.Width - 16);
                float my = mm.Y + 24 + (e.Pos.Z + 22) / 44f * (mm.Height - 32);
                _batch.Draw(_pixel, new XnaRectangle((int)mx - 2, (int)my - 2, 5, 5), red);
            }
            float px = mm.X + 8 + (_player.X + 22) / 44f * (mm.Width - 16);
            float py = mm.Y + 24 + (_player.Z + 22) / 44f * (mm.Height - 32);
            _batch.Draw(_pixel, new XnaRectangle((int)px - 3, (int)py - 3, 7, 7), redHi);

            if (_loadoutOpen)
            {
                _batch.Draw(_pixel, LoadoutPanel, new Color(9, 15, 22, 240));
                _batch.Draw(_pixel, new XnaRectangle(LoadoutPanel.X, LoadoutPanel.Y, LoadoutPanel.Width, 3), red);
                _batch.Draw(TextTex("CHOOSE YOUR WEAPON", 24, red), new Vector2(LoadoutPanel.X + 24, LoadoutPanel.Y + 18), Color.White);
                for (int i = 0; i < _weapons.Length; i++)
                {
                    var weap = _weapons[i];
                    var row = new XnaRectangle(LoadoutPanel.X + 24, LoadoutPanel.Y + 70 + i * 58, LoadoutPanel.Width - 48, 46);
                    bool hover = ms.X >= row.X && ms.X < row.Right && ms.Y >= row.Y && ms.Y < row.Bottom;
                    _batch.Draw(_pixel, row, i == _weaponIndex ? new Color(155, 89, 255, 220) : hover ? new Color(48, 34, 75, 230) : new Color(24, 18, 39, 230));
                    _batch.Draw(TextTex($"{weap.Name}   DMG {weap.Damage}   MAG {weap.Mag}", 15,
                        i == _weaponIndex ? new Color(9, 15, 22) : Color.White),
                        new Vector2(row.X + 12, row.Y + 12), Color.White);
                }
                _batch.Draw(TextTex("CLICK TO EQUIP  -  WEAPONS BUTTON TO CLOSE", 12, new Color(136, 151, 159)),
                    new Vector2(LoadoutPanel.X + 24, LoadoutPanel.Bottom - 30), Color.White);
            }
            _batch.End();
        }
    }
}
