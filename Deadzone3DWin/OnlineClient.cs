// OnlineClient.cs — versão OFFLINE do Deadzone3DWin.
// Mantém a mesma API usada pelas UIs, mas sem multiplayer/rede.
using System;
using System.Text.Json;
using System.Threading.Tasks;

namespace Deadzone2D
{
    public sealed class OnlineConfig
    {
        public bool Enabled { get; set; } = false;
        public string ServerUrl { get; set; } = "";
    }

    public static class OnlineClient
    {
        public static OnlineConfig Config { get; } = new();
        public static bool Connected => false;
        public static string Token { get; private set; } = "";
        public static string? LastError { get; private set; } = "Offline edition: multiplayer is disabled.";
        public static Action<string, JsonElement>? OnMessage { get; set; }
        public static string ConfigPath => "";

        public static void Load(string appDir) { }
        public static void SaveUrl(string url) { }
        public static void SaveToken(string token) { Token = token; }
        public static void ClearToken() { Token = ""; }
        public static void Disconnect() { }

        public static Task<bool> Connect()
        {
            LastError = "Offline edition: multiplayer is disabled.";
            return Task.FromResult(false);
        }

        public static Task<(bool Ok, string Error, JsonElement Profile)> Register(string email, string password, string nick)
            => Task.FromResult((false, "Offline edition: registration is disabled.", default(JsonElement)));

        public static Task<(bool Ok, string Error, JsonElement Profile)> Login(string email, string password)
            => Task.FromResult((false, "Offline edition: online sign-in is disabled.", default(JsonElement)));

        public static void Send(string type, object? data = null) { }
    }
}
