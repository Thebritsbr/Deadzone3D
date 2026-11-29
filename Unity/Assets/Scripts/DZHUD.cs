using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Deadzone3D
{
    public class DZHUD : MonoBehaviour
    {
        public static DZHUD Instance { get; private set; }

        Text _hp, _ammo, _kills, _feed, _mode;
        Image _hit;
        GameObject _loadout, _loading;
        Image _loadBar, _minimapPlayer;
        Text _pcLabel, _mobileLabel;
        readonly List<Image> _mapDots = new();
        float _feedT, _hitT, _loadT = 1.8f;
        bool _pc = true, _mobile = true;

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

            // Loading screen
            _loading = new GameObject("loading", typeof(RectTransform), typeof(Image));
            _loading.transform.SetParent(root, false);
            var lr = _loading.GetComponent<RectTransform>();
            lr.anchorMin = Vector2.zero; lr.anchorMax = Vector2.one; lr.offsetMin = lr.offsetMax = Vector2.zero;
            _loading.GetComponent<Image>().color = new Color(.035f, .06f, .09f, 1f);
            Label(_loading.transform, "title", "DEADZONE3D", 54, new Color(.93f, .91f, .88f),
                new Vector2(.5f, .5f), new Vector2(0, 60), new Vector2(700, 80));
            Label(_loading.transform, "sub", "LOADING ARENA", 16, new Color(1f, .27f, .33f),
                new Vector2(.5f, .5f), new Vector2(0, 0), new Vector2(400, 30));
            var barBg = new GameObject("barBg", typeof(RectTransform), typeof(Image));
            barBg.transform.SetParent(_loading.transform, false);
            var bgr = barBg.GetComponent<RectTransform>();
            bgr.anchorMin = bgr.anchorMax = new Vector2(.5f, .5f);
            bgr.anchoredPosition = new Vector2(0, -40); bgr.sizeDelta = new Vector2(400, 8);
            barBg.GetComponent<Image>().color = new Color(.2f, .25f, .3f);
            var bar = new GameObject("bar", typeof(RectTransform), typeof(Image));
            bar.transform.SetParent(barBg.transform, false);
            var br = bar.GetComponent<RectTransform>();
            br.anchorMin = new Vector2(0, 0); br.anchorMax = new Vector2(0, 1);
            br.pivot = new Vector2(0, .5f); br.offsetMin = new Vector2(0, 0); br.offsetMax = new Vector2(0, 0);
            _loadBar = bar.GetComponent<Image>();
            _loadBar.color = new Color(1f, .27f, .33f);

            // Platform toggles (both may be selected)
            _pcLabel = Button(root, "btnPc", "PC: ON", new Vector2(-20, -196), new Vector2(170, 30), TogglePc).GetComponentInChildren<Text>();
            _mobileLabel = Button(root, "btnMobile", "MOBILE: ON", new Vector2(-20, -234), new Vector2(170, 30), ToggleMobile).GetComponentInChildren<Text>();

            // Minimap
            var mm = new GameObject("minimap", typeof(RectTransform), typeof(Image));
            mm.transform.SetParent(root, false);
            var mr = mm.GetComponent<RectTransform>();
            mr.anchorMin = mr.anchorMax = new Vector2(0, 0);
            mr.pivot = new Vector2(0, 0); mr.anchoredPosition = new Vector2(20, 90); mr.sizeDelta = new Vector2(180, 140);
            mm.GetComponent<Image>().color = new Color(.04f, .08f, .12f, .8f);
            Label(mm.transform, "t", "MAP / TRAINING", 11, new Color(.55f, .62f, .68f),
                new Vector2(.5f, 1), new Vector2(0, -12), new Vector2(170, 18));
            var playerDot = new GameObject("me", typeof(RectTransform), typeof(Image));
            playerDot.transform.SetParent(mm.transform, false);
            var pr = playerDot.GetComponent<RectTransform>();
            pr.anchorMin = pr.anchorMax = new Vector2(0, 0); pr.sizeDelta = new Vector2(7, 7);
            _minimapPlayer = playerDot.GetComponent<Image>();
            _minimapPlayer.color = new Color(.3f, .79f, .94f);
            for (int i = 0; i < 8; i++)
            {
                var d = new GameObject("bot" + i, typeof(RectTransform), typeof(Image));
                d.transform.SetParent(mm.transform, false);
                var dr = d.GetComponent<RectTransform>();
                dr.anchorMin = dr.anchorMax = new Vector2(0, 0); dr.sizeDelta = new Vector2(5, 5);
                var img = d.GetComponent<Image>(); img.color = new Color(1f, .27f, .33f);
                img.enabled = false;
                _mapDots.Add(img);
            }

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

        void TogglePc() { _pc = !_pc; if (_pcLabel) _pcLabel.text = _pc ? "PC: ON" : "PC: OFF"; }
        void ToggleMobile() { _mobile = !_mobile; if (_mobileLabel) _mobileLabel.text = _mobile ? "MOBILE: ON" : "MOBILE: OFF"; }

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
