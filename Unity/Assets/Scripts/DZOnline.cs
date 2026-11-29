using System;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Net.WebSockets;
using UnityEngine;
using UnityEngine.Networking;

namespace Deadzone3D
{
    public class DZOnline : MonoBehaviour
    {
        public bool Connected { get; private set; }
        public string Nick { get; private set; } = "GUEST";

        ClientWebSocket _ws;
        CancellationTokenSource _cts;
        string _token = "";

        public async void Queue(string mode = "computer", int team = 1)
        {
            try { await Connect(); }
            catch (Exception e) { Debug.LogWarning("Online: " + e.Message); return; }
            if (!Connected) return;
            Send("queue:join", $"{{\"mode\":\"{mode}\",\"teamSize\":{team},\"gameMode\":\"deal_duo\"}}");
        }

        async Task Connect()
        {
            if (Connected) return;
            if (string.IsNullOrEmpty(_token)) { Debug.LogWarning("No online session. Sign in with Google first."); return; }
            _cts = new CancellationTokenSource();
            _ws = new ClientWebSocket();
            string url = DZGameData.ServerUrl.Replace("https://", "wss://").Replace("http://", "ws://")
                         + "/ws?token=" + Uri.EscapeDataString(_token);
            await _ws.ConnectAsync(new Uri(url), _cts.Token);
            Connected = true;
            _ = Task.Run(Receive);
        }

        async Task Receive()
        {
            var buf = new byte[65536];
            try
            {
                while (_ws != null && _ws.State == WebSocketState.Open)
                {
                    var r = await _ws.ReceiveAsync(new ArraySegment<byte>(buf), _cts.Token);
                    if (r.MessageType == WebSocketMessageType.Close) break;
                    string json = Encoding.UTF8.GetString(buf, 0, r.Count);
                    MainThread(() =>
                    {
                        if (json.Contains("\"type\":\"match:start\"")) DZHUD.Instance?.Feed("MATCH FOUND");
                    });
                }
            }
            catch { }
            Connected = false;
        }

        public void Send(string type, string jsonFields)
        {
            if (!Connected || _ws == null) return;
            string body = "{\"type\":\"" + type + "\"" + (string.IsNullOrEmpty(jsonFields) ? "" : "," + jsonFields) + "}";
            var bytes = Encoding.UTF8.GetBytes(body);
            _ = _ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None);
        }

        public void SendState(Vector3 pos, float yaw)
        {
            if (!Connected) return;
            float nx = (pos.x + 22f) / 44f, ny = (pos.z + 22f) / 44f;
            Send("match:state", $"\"x\":{nx:0.000},\"y\":{ny:0.000},\"angle\":{yaw:0.000},\"weapon\":\"glock\",\"firing\":false");
        }

        public void SendShot(float damage)
        {
            if (!Connected) return;
            var p = DZBoot.Instance ? DZBoot.Instance.Player.transform.position : Vector3.zero;
            float nx = (p.x + 22f) / 44f, ny = (p.z + 22f) / 44f;
            float yaw = p.eulerAngles.y * Mathf.Deg2Rad;
            Send("match:shot", $"\"x\":{nx:0.000},\"y\":{ny:0.000},\"angle\":{yaw:0.000},\"damage\":{damage:0}");
        }

        static void MainThread(Action a) { /* Unity APIs must run on main thread; only HUD calls here. */ a(); }

        public void SetSession(string token, string nick) { _token = token; Nick = nick; }

        void OnDestroy()
        {
            try { _ws?.CloseAsync(WebSocketCloseStatus.NormalClosure, "bye", CancellationToken.None).GetAwaiter().GetResult(); } catch { }
            _cts?.Cancel();
        }
    }
}
