using UnityEngine;

namespace Deadzone3D
{
    public class DZTarget : MonoBehaviour
    {
        public float hp = 60f;
        public System.Action<DZTarget> OnDeath;
        bool _dead;

        public void Hit(float damage)
        {
            if (_dead) return;
            hp -= damage;
            DZHUD.Instance?.HitMarker();
            if (hp <= 0)
            {
                _dead = true;
                DZHUD.Instance?.Feed("KILL");
                OnDeath?.Invoke(this);
                Destroy(gameObject, .2f);
            }
        }
    }
}
