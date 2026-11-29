using UnityEngine;
using UnityEngine.UI;

namespace Deadzone3D
{
    public class DZHUD : MonoBehaviour
    {
        public static DZHUD Instance { get; private set; }

        Text _hp, _ammo, _kills, _feed, _mode;
        Image _hit;
        GameObject _loadout;
        float _feedT, _hitT;

        void Awake() { Instance = this; }

        static Font Font()
        {
            try { return Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); }
            catch { return Resources.GetBuiltinResource<Font>("Arial.ttf"); }
        }

        static Text Label(Transform parent, string name, string text, int size, Color color,
            Vector2 anchor, Vector2 pos, Vector2 dims)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            var r = go.GetComponent<RectTransform>();
            r.anchorMin = r.anchorMax = anchor;
            r.pivot = new Vector2(.5f, .5f);
            r.anchoredPosition = pos; r.sizeDelta = dims;
            var t = go.GetComponent<Text>();
            t.text = text; t.font = Font(); t.fontSize = size; t.color = color;
            t.alignment = TextAnchor.MiddleCenter;
            return t;
        }

        static Button Button(Transform parent, string name, string text, Vector2 pos, Vector2 dims, UnityEngine.Events.UnityAction action)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image), typeof(Button));
            go.transform.SetParent(parent, false);
            var r = go.GetComponent<RectTransform>();
            r.anchorMin = r.anchorMax = new Vector2(1, 1);
            r.pivot = new Vector2(1, 1);
            r.anchoredPosition = pos; r.sizeDelta = dims;
            var img = go.GetComponent<Image>();
            img.color = new Color(.09f, .16f, .23f, .92f);
            var b = go.GetComponent<Button>();
            b.targetGraphic = img;
            b.onClick.AddListener(action);
            Label(go.transform, "label", text, 14, new Color(.93f, .91f, .88f), new Vector2(.5f, .5f), Vector2.zero, dims);
            return b;
        }

        public void Build()
        {
            var canvasGo = new GameObject("DZHUD", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            var canvas = canvasGo.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasGo.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280, 720);
            var root = canvasGo.transform;

            _hp = Label(root, "hp", "HP 100", 20, Color.white, new Vector2(0, 0), new Vector2(130, 40), new Vector2(240, 40));
            _ammo = Label(root, "ammo", "12 / 60", 22, Color.white, new Vector2(1, 0), new Vector2(-130, 40), new Vector2(220, 40));
            _kills = Label(root, "kills", "KILLS 0", 18, new Color(1f, .77f, .26f), new Vector2(.5f, 1), new Vector2(0, -40), new Vector2(200, 36));
            _mode = Label(root, "mode", "COMPUTER + MOBILE", 13, new Color(.55f, .62f, .68f), new Vector2(.5f, 1), new Vector2(0, -68), new Vector2(300, 24));
            _feed = Label(root, "feed", "", 18, new Color(1f, .77f, .26f), new Vector2(.5f, .5f), new Vector2(0, 60), new Vector2(320, 32));

            var hitGo = new GameObject("hit", typeof(RectTransform), typeof(Image));
            hitGo.transform.SetParent(root, false);
            var hr = hitGo.GetComponent<RectTransform>();
            hr.anchorMin = hr.anchorMax = new Vector2(.5f, .5f);
            hr.sizeDelta = new Vector2(28, 2);
            _hit = hitGo.GetComponent<Image>();
            _hit.color = new Color(1f, .27f, .33f, 0);

            Button(root, "btnTraining", "TRAINING", new Vector2(-20, -70), new Vector2(170, 34),
                () => { var a = DZBoot.Instance.Arena; a.SetTraining(!a.Training); SetTraining(a.Training); });
            Button(root, "btnWeapons", "WEAPONS", new Vector2(-20, -112), new Vector2(170, 34), OpenLoadout);
            Button(root, "btnExit", "ALT: UNLOCK MOUSE", new Vector2(-20, -154), new Vector2(170, 34), () => { });

            BuildLoadout(root);
        }

        void BuildLoadout(Transform root)
        {
            var go = new GameObject("loadout", typeof(RectTransform), typeof(Image));
            go.transform.SetParent(root, false);
            var r = go.GetComponent<RectTransform>();
            r.anchorMin = r.anchorMax = new Vector2(.5f, .5f);
            r.sizeDelta = new Vector2(480, 420);
            go.GetComponent<Image>().color = new Color(.04f, .08f, .12f, .96f);
            Label(go.transform, "title", "CHOOSE YOUR WEAPON", 24, new Color(1f, .27f, .33f),
                new Vector2(.5f, 1), new Vector2(0, -30), new Vector2(460, 40));
            for (int i = 0; i < DZGameData.Weapons.Length; i++)
            {
                int idx = i;
                var w = DZGameData.Weapons[i];
                var rowGo = new GameObject("w" + i, typeof(RectTransform), typeof(Image), typeof(Button));
                rowGo.transform.SetParent(go.transform, false);
                var rr = rowGo.GetComponent<RectTransform>();
                rr.anchorMin = rr.anchorMax = new Vector2(.5f, 1);
                rr.anchoredPosition = new Vector2(0, -80 - i * 56);
                rr.sizeDelta = new Vector2(440, 46);
                rowGo.GetComponent<Image>().color = new Color(.12f, .19f, .26f);
                rowGo.GetComponent<Button>().onClick.AddListener(() =>
                {
                    DZBoot.Instance.Weapon.Equip(idx);
                    CloseLoadout();
                });
                Label(rowGo.transform, "t", $"{w.name}   DMG {w.damage}   MAG {w.mag}", 15,
                    Color.white, new Vector2(.5f, .5f), Vector2.zero, new Vector2(430, 40));
            }
            Button(go.transform, "close", "CLOSE", new Vector2(0, -380), new Vector2(160, 36), CloseLoadout);
            go.SetActive(false);
            _loadout = go;
        }

        public void OpenLoadout() { if (_loadout) _loadout.SetActive(true); }
        public void CloseLoadout() { if (_loadout) _loadout.SetActive(false); }

        public void Feed(string text) { if (_feed) { _feed.text = text; _feedT = 1.2f; } }
        public void HitMarker() { _hitT = .12f; }
        public void SetKills(int n) { if (_kills) _kills.text = "KILLS " + n; }
        public void SetTraining(bool on) { if (_mode) _mode.text = on ? "TRAINING ZONE - BOTS ON" : "COMPUTER + MOBILE"; }

        void Update()
        {
            if (_feed && _feedT > 0) { _feedT -= Time.deltaTime; if (_feedT <= 0) _feed.text = ""; }
            if (_hit)
            {
                var c = _hit.color;
                c.a = _hitT > 0 ? 1f : 0f;
                _hit.color = c;
                _hitT -= Time.deltaTime;
            }
            var w = DZBoot.Instance ? DZBoot.Instance.Weapon : null;
            if (w && _ammo) _ammo.text = w.Mag + " / " + w.Reserve;
        }
    }
}
