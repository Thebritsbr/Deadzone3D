using System.Collections.Generic;
using UnityEngine;

namespace Deadzone3D
{
    public class DZArena : MonoBehaviour
    {
        public bool Training { get; private set; }
        public int Kills { get; private set; }

        readonly List<DZTarget> _bots = new();
        GameObject _botPrefab;
        Material _wall, _floor, _wood;

        void Awake()
        {
            _wall = NewMat(new Color(.42f, .48f, .56f));
            _floor = NewMat(new Color(.30f, .35f, .42f));
            _wood = NewMat(new Color(.62f, .45f, .28f));
            _botPrefab = Resources.Load<GameObject>("Models/Characters/character");
            Build();
        }

        static Material NewMat(Color c)
        {
            var m = new Material(Shader.Find("Standard"));
            m.color = c; m.metallic = .1f; m.smoothness = .25f;
            return m;
        }

        void Block(Vector3 pos, Vector3 size, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.transform.SetParent(transform);
            go.transform.position = pos;
            go.transform.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = mat;
        }

        void Build()
        {
            Block(new Vector3(0, -.25f, 0), new Vector3(80, .5f, 80), _floor);
            // Outer walls
            Block(new Vector3(0, 2, -24), new Vector3(50, 4, 2), _wall);
            Block(new Vector3(0, 2, 24), new Vector3(50, 4, 2), _wall);
            Block(new Vector3(-24, 2, 0), new Vector3(2, 4, 50), _wall);
            Block(new Vector3(24, 2, 0), new Vector3(2, 4, 50), _wall);
            // Central room with doorways on every side
            Block(new Vector3(-6, 1.6f, -3.4f), new Vector3(2, 3.2f, 3.2f), _wall);
            Block(new Vector3(-6, 1.6f, 3.4f), new Vector3(2, 3.2f, 3.2f), _wall);
            Block(new Vector3(6, 1.6f, -3.4f), new Vector3(2, 3.2f, 3.2f), _wall);
            Block(new Vector3(6, 1.6f, 3.4f), new Vector3(2, 3.2f, 3.2f), _wall);
            Block(new Vector3(-3.4f, 1.6f, -5), new Vector3(3.2f, 3.2f, 2), _wall);
            Block(new Vector3(3.4f, 1.6f, -5), new Vector3(3.2f, 3.2f, 2), _wall);
            Block(new Vector3(-3.4f, 1.6f, 5), new Vector3(3.2f, 3.2f, 2), _wall);
            Block(new Vector3(3.4f, 1.6f, 5), new Vector3(3.2f, 3.2f, 2), _wall);
            // Cover
            Block(new Vector3(-12, .75f, -10), new Vector3(6, 1.5f, 2), _wood);
            Block(new Vector3(10, .75f, -12), new Vector3(2, 1.5f, 7), _wood);
            Block(new Vector3(-9, .75f, 11), new Vector3(7, 1.5f, 2), _wood);
            Block(new Vector3(13, .75f, 9), new Vector3(3, 1.5f, 6), _wood);
            Block(new Vector3(2, .75f, -3), new Vector3(1.5f, 1.5f, 1.5f), _wood);
            Block(new Vector3(-3, .75f, 4), new Vector3(1.5f, 1.5f, 1.5f), _wood);
        }

        public void SetTraining(bool on)
        {
            Training = on;
            foreach (var b in _bots) if (b) Destroy(b.gameObject);
            _bots.Clear();
            Kills = 0;
        }

        void Update()
        {
            if (!Training) return;
            if (_bots.Count < 6 && Random.value < Time.deltaTime * .8f) SpawnBot();
            foreach (var b in _bots)
            {
                if (!b) continue;
                var player = DZBoot.Instance ? DZBoot.Instance.Player : null;
                if (!player) continue;
                Vector3 dir = player.transform.position - b.transform.position; dir.y = 0;
                if (dir.magnitude > 1.6f)
                {
                    b.transform.position += dir.normalized * 2.6f * Time.deltaTime;
                    b.transform.rotation = Quaternion.LookRotation(dir.normalized);
                }
            }
        }

        void SpawnBot()
        {
            float a = Random.value * Mathf.PI * 2f;
            var pos = new Vector3(Mathf.Cos(a) * 17f, 0, Mathf.Sin(a) * 17f);
            GameObject go;
            if (_botPrefab) go = Instantiate(_botPrefab, pos, Quaternion.identity);
            else { go = GameObject.CreatePrimitive(PrimitiveType.Capsule); go.transform.position = pos; }
            var target = go.GetComponent<DZTarget>() ?? go.AddComponent<DZTarget>();
            target.hp = 60f;
            target.OnDeath = t => { Kills++; _bots.Remove(t); DZHUD.Instance?.SetKills(Kills); };
            _bots.Add(target);
        }
    }
}
