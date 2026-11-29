using UnityEngine;

namespace Deadzone3D
{
    public class DZBoot : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void AutoBoot()
        {
            if (FindObjectOfType<DZBoot>() == null)
                new GameObject("DZBoot").AddComponent<DZBoot>();
        }

        public static DZBoot Instance { get; private set; }
        public GameObject Player { get; private set; }
        public DZWeaponController Weapon { get; private set; }
        public DZArena Arena { get; private set; }
        public DZOnline Online { get; private set; }

        void Awake()
        {
            Instance = this;
            Physics.gravity = new Vector3(0, -18f, 0);

            var arenaGo = new GameObject("Arena");
            Arena = arenaGo.AddComponent<DZArena>();

            Player = new GameObject("Player");
            Player.transform.position = new Vector3(0, 1.2f, 0);
            var cc = Player.AddComponent<CharacterController>();
            cc.height = 1.8f; cc.radius = .35f; cc.center = new Vector3(0, .9f, 0);
            var fps = Player.AddComponent<DZFirstPersonController>();

            var camGo = new GameObject("Camera");
            camGo.transform.SetParent(Player.transform);
            camGo.transform.localPosition = new Vector3(0, 1.62f, 0);
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 75f; cam.nearClipPlane = .05f; cam.farClipPlane = 160f;
            camGo.tag = "MainCamera";
            camGo.AddComponent<AudioListener>();

            var pivot = new GameObject("ViewmodelPivot");
            pivot.transform.SetParent(camGo.transform);
            var light = new GameObject("MuzzleLight");
            light.transform.SetParent(camGo.transform);
            light.transform.localPosition = new Vector3(0, -.1f, .8f);
            var ml = light.AddComponent<Light>();
            ml.type = LightType.Point; ml.range = 5f; ml.intensity = 0f; ml.color = new Color(1f, .8f, .4f);

            Weapon = Player.AddComponent<DZWeaponController>();
            Weapon.Controller = fps;
            Weapon.ViewmodelPivot = pivot.transform;
            Weapon.Muzzle = light.transform;
            Weapon.MuzzleLight = ml;

            var hud = new GameObject("HUD");
            var h = hud.AddComponent<DZHUD>();
            h.Build();

            Online = gameObject.AddComponent<DZOnline>();
        }
    }
}
