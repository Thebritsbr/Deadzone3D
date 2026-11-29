using UnityEngine;

namespace Deadzone3D
{
    [RequireComponent(typeof(CharacterController))]
    public class DZFirstPersonController : MonoBehaviour
    {
        public float walkSpeed = 5.6f, sprintSpeed = 8.5f, lookSensitivity = .12f;
        public bool MouseLocked { get; private set; } = true;

        CharacterController _cc;
        Camera _cam;
        float _pitch, _yaw;
        Vector3 _velocity;

        void Awake()
        {
            _cc = GetComponent<CharacterController>();
            _cam = GetComponentInChildren<Camera>();
            _yaw = transform.eulerAngles.y;
            Cursor.lockState = CursorLockMode.Locked;
            Cursor.visible = false;
        }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.LeftAlt) || Input.GetKeyDown(KeyCode.RightAlt))
            {
                MouseLocked = !MouseLocked;
                Cursor.lockState = MouseLocked ? CursorLockMode.Locked : CursorLockMode.None;
                Cursor.visible = !MouseLocked;
            }
            if (MouseLocked)
            {
                _yaw += Input.GetAxis("Mouse X") * lookSensitivity * 10f;
                _pitch = Mathf.Clamp(_pitch - Input.GetAxis("Mouse Y") * lookSensitivity * 10f, -80f, 80f);
                transform.rotation = Quaternion.Euler(0, _yaw, 0);
                if (_cam) _cam.transform.localRotation = Quaternion.Euler(_pitch, 0, 0);
            }

            float x = Input.GetAxis("Horizontal"), z = Input.GetAxis("Vertical");
            float speed = Input.GetKey(KeyCode.LeftShift) ? sprintSpeed : walkSpeed;
            Vector3 move = (transform.right * x + transform.forward * z) * speed;
            if (_cc.isGrounded && _velocity.y < 0) _velocity.y = -2f;
            _velocity.y += Physics.gravity.y * Time.deltaTime;
            _cc.Move((move + _velocity) * Time.deltaTime);
        }
    }
}
