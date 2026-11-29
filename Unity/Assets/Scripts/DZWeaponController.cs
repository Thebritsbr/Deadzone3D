using UnityEngine;

namespace Deadzone3D
{
    public class DZWeaponController : MonoBehaviour
    {
        public DZFirstPersonController Controller;
        public Transform ViewmodelPivot;
        public Transform Muzzle;
        public Light MuzzleLight;

        WeaponDef _def;
        GameObject _viewmodel;
        int _mag, _reserve;
        float _cd, _reloadT, _recoil, _bob;
        Vector3 _basePos;

        public int Mag => _mag;
        public int Reserve => _reserve;
        public string Name => _def.name;

        public void Equip(int index)
        {
            _def = DZGameData.Weapons[Mathf.Clamp(index, 0, DZGameData.Weapons.Length - 1)];
            _mag = _def.mag; _reserve = _def.mag * 5; _reloadT = 0;
            if (_viewmodel) Destroy(_viewmodel);
            var prefab = Resources.Load<GameObject>("Models/Weapons/" + _def.model);
            if (prefab)
            {
                _viewmodel = Instantiate(prefab, ViewmodelPivot);
                _viewmodel.transform.localPosition = new Vector3(.28f, -.30f, .55f);
                _viewmodel.transform.localRotation = Quaternion.Euler(0, 18f, -8f);
                _viewmodel.transform.localScale = Vector3.one * 1.6f;
                foreach (var r in _viewmodel.GetComponentsInChildren<Renderer>())
                {
                    var mat = new Material(Shader.Find("Standard"));
                    mat.color = new Color(.55f, .6f, .68f);
                    mat.metallic = .55f; mat.smoothness = .35f;
                    r.material = mat;
                }
            }
            _basePos = _viewmodel ? _viewmodel.transform.localPosition : Vector3.zero;
        }

        void Start() { Equip(0); }

        void Update()
        {
            if (_cd > 0) _cd -= Time.deltaTime;
            if (_reloadT > 0)
            {
                _reloadT -= Time.deltaTime;
                if (_reloadT <= 0)
                {
                    int add = Mathf.Min(_def.mag - _mag, _reserve);
                    _mag += add; _reserve -= add;
                }
            }
            if (Input.GetKeyDown(KeyCode.R) && _mag < _def.mag && _reserve > 0)
                _reloadT = _def.reload;

            if (_viewmodel)
            {
                float bob = Mathf.Sin(Time.time * 9f) * (Controller && Controller.MouseLocked ? .012f : 0f);
                _recoil = Mathf.Lerp(_recoil, 0, Time.deltaTime * 9f);
                _viewmodel.transform.localPosition = _basePos + new Vector3(bob, -Mathf.Abs(bob) - _recoil * .12f, -_recoil * .25f);
                _viewmodel.transform.localRotation = Quaternion.Euler(-_recoil * 24f, 18f, -8f);
            }
            if (MuzzleLight) MuzzleLight.intensity = Mathf.Lerp(MuzzleLight.intensity, 0, Time.deltaTime * 14f);

            if (Controller == null || !Controller.MouseLocked || _reloadT > 0 || _cd > 0) return;
            if (Input.GetButton("Fire1"))
            {
                if (_mag <= 0) { _reloadT = _def.reload; return; }
                Shoot();
            }
        }

        void Shoot()
        {
            _mag--; _cd = _def.fireInterval; _recoil = Mathf.Min(.55f, _recoil + .22f);
            Camera cam = Controller.GetComponentInChildren<Camera>();
            if (cam)
            {
                Vector3 dir = cam.transform.forward;
                dir += cam.transform.right * Random.Range(-_def.spread, _def.spread);
                dir += cam.transform.up * Random.Range(-_def.spread, _def.spread);
                if (Physics.Raycast(cam.transform.position, dir.normalized, out RaycastHit hit, _def.range))
                {
                    var target = hit.collider.GetComponent<DZTarget>();
                    if (target) target.Hit(_def.damage);
                }
            }
            if (MuzzleLight) MuzzleLight.intensity = 3f;
            DZHUD.Instance?.Feed("FIRE");
        }

        public void ReloadAll() { _mag = _def.mag; _reserve = _def.mag * 5; }
    }
}
