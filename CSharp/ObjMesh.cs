// ObjMesh.cs — minimal OBJ loader for Deadzone3D (positions + flat normals).
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework;

namespace Deadzone2D
{
    public sealed class ObjMesh
    {
        public VertexBuffer Vertices { get; }
        public IndexBuffer Indices { get; }
        public int TriangleCount { get; }
        public int VertexCount { get; }

        private ObjMesh(VertexBuffer vb, IndexBuffer ib, int tris, int verts)
        {
            Vertices = vb; Indices = ib; TriangleCount = tris; VertexCount = verts;
        }

        public static ObjMesh Load(GraphicsDevice device, string path, float targetSize = 0f, bool standOnGround = false)
        {
            var positions = new System.Collections.Generic.List<Vector3>();
            var uvs = new System.Collections.Generic.List<Vector2>();
            var normals = new System.Collections.Generic.List<Vector3>();
            var faces = new System.Collections.Generic.List<int[]>();
            var faceUvs = new System.Collections.Generic.List<int[]>();
            var faceNormals = new System.Collections.Generic.List<int[]>();
            foreach (var raw in System.IO.File.ReadAllLines(path))
            {
                var line = raw.Trim();
                if (line.Length == 0 || line.StartsWith("#")) continue;
                var parts = line.Split(new[] { ' ' }, System.StringSplitOptions.RemoveEmptyEntries);
                if (parts[0] == "v" && parts.Length >= 4)
                {
                    float x = Invariant(parts[1]), y = Invariant(parts[2]), z = Invariant(parts[3]);
                    positions.Add(new Vector3(x, y, z));
                }
                else if (parts[0] == "vt" && parts.Length >= 3)
                {
                    // OBJ conta o V de baixo pra cima; o MonoGame, de cima pra baixo
                    uvs.Add(new Vector2(Invariant(parts[1]), 1f - Invariant(parts[2])));
                }
                else if (parts[0] == "vn" && parts.Length >= 4)
                {
                    normals.Add(new Vector3(Invariant(parts[1]), Invariant(parts[2]), Invariant(parts[3])));
                }
                else if (parts[0] == "f" && parts.Length >= 4)
                {
                    var ids = new System.Collections.Generic.List<int>();
                    var uvIds = new System.Collections.Generic.List<int>();
                    var normIds = new System.Collections.Generic.List<int>();
                    for (int i = 1; i < parts.Length; i++)
                    {
                        var bits = parts[i].Split('/');
                        if (int.TryParse(bits[0], out int id)) ids.Add(id - 1);
                        uvIds.Add(bits.Length > 1 && int.TryParse(bits[1], out int u) ? u - 1 : -1);
                        normIds.Add(bits.Length > 2 && int.TryParse(bits[2], out int nn) ? nn - 1 : -1);
                    }
                    for (int i = 1; i + 1 < ids.Count; i++)
                    {
                        faces.Add(new[] { ids[0], ids[i], ids[i + 1] });
                        faceUvs.Add(new[] { uvIds[0], uvIds[i], uvIds[i + 1] });
                        faceNormals.Add(new[] { normIds[0], normIds[i], normIds[i + 1] });
                    }
                }
            }

            if (targetSize > 0f && positions.Count > 0)
            {
                var min = new Vector3(float.MaxValue);
                var max = new Vector3(float.MinValue);
                foreach (var p in positions)
                {
                    min = Vector3.Min(min, p);
                    max = Vector3.Max(max, p);
                }
                float extent = MathHelper.Max(max.X - min.X, MathHelper.Max(max.Y - min.Y, max.Z - min.Z));
                if (extent > .00001f)
                {
                    float factor = targetSize / extent;
                    var center = (min + max) * .5f;
                    for (int i = 0; i < positions.Count; i++)
                    {
                        var p = (positions[i] - center) * factor;
                        if (standOnGround) p.Y += targetSize * .5f;
                        positions[i] = p;
                    }
                }
            }

            var verts = new System.Collections.Generic.List<VertexPositionNormalTexture>();
            for (int fi = 0; fi < faces.Count; fi++)
            {
                var f = faces[fi];
                if (f[0] < 0 || f[0] >= positions.Count ||
                    f[1] < 0 || f[1] >= positions.Count ||
                    f[2] < 0 || f[2] >= positions.Count) continue;
                var a = positions[f[0]]; var b = positions[f[1]]; var c = positions[f[2]];
                var fn = faceNormals[fi];
                var normal = fn[0] >= 0 && fn[0] < normals.Count
                    ? normals[fn[0]]
                    : Vector3.Normalize(Vector3.Cross(b - a, c - a));
                if (normal.LengthSquared() < .01f) normal = Vector3.Up;
                var fu = faceUvs[fi];
                Vector2 Uv(int k) => fu[k] >= 0 && fu[k] < uvs.Count ? uvs[fu[k]] : new Vector2(k == 0 ? 0 : k == 1 ? 1 : 0, k == 0 ? 0 : 1);
                Vector3 Nrm(int k) => fn[k] >= 0 && fn[k] < normals.Count ? normals[fn[k]] : normal;
                verts.Add(new VertexPositionNormalTexture(a, Nrm(0), Uv(0)));
                verts.Add(new VertexPositionNormalTexture(b, Nrm(1), Uv(1)));
                verts.Add(new VertexPositionNormalTexture(c, Nrm(2), Uv(2)));
            }
            if (verts.Count == 0) throw new System.Exception("OBJ has no triangles: " + path);

            var vb = new VertexBuffer(device, VertexPositionNormalTexture.VertexDeclaration,
                verts.Count, BufferUsage.WriteOnly);
            vb.SetData(verts.ToArray());
            // 16 bits so vai ate 65535; modelo detalhado precisa de 32 bits (perfil HiDef)
            IndexBuffer ib;
            if (verts.Count <= ushort.MaxValue)
            {
                ib = new IndexBuffer(device, IndexElementSize.SixteenBits, verts.Count, BufferUsage.WriteOnly);
                ib.SetData(Enumerable.Range(0, verts.Count).Select(i => (ushort)i).ToArray());
            }
            else
            {
                ib = new IndexBuffer(device, IndexElementSize.ThirtyTwoBits, verts.Count, BufferUsage.WriteOnly);
                ib.SetData(Enumerable.Range(0, verts.Count).ToArray());
            }
            return new ObjMesh(vb, ib, verts.Count / 3, verts.Count);
        }

        private static float Invariant(string s) =>
            float.Parse(s, System.Globalization.CultureInfo.InvariantCulture);
    }
}
