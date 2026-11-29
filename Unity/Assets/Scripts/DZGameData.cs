using System;
using UnityEngine;

namespace Deadzone3D
{
    [Serializable]
    public struct WeaponDef
    {
        public string id, name, model;
        public int damage, mag;
        public float fireInterval, reload, spread, range;
        public Color accent;
    }

    public static class DZGameData
    {
        public const string ServerUrl = "https://deadzone2d.onrender.com";
        public const string Version = "1.3.0";

        public static readonly WeaponDef[] Weapons =
        {
            new WeaponDef { id="glock", name="GLOCK-18", model="Glock", damage=26, mag=12, fireInterval=.17f, reload=1.05f, spread=.035f, range=760f, accent=new Color(1f,.27f,.33f) },
            new WeaponDef { id="mp40", name="MP40", model="Mp40", damage=18, mag=32, fireInterval=.085f, reload=1.35f, spread=.062f, range=650f, accent=new Color(1f,.8f,.47f) },
            new WeaponDef { id="ak47", name="AK-47", model="Ak47", damage=33, mag=30, fireInterval=.12f, reload=1.55f, spread=.042f, range=980f, accent=new Color(.96f,.65f,.36f) },
            new WeaponDef { id="awm", name="AWM", model="SniperAWM", damage=90, mag=5, fireInterval=1.25f, reload=2.5f, spread=.008f, range=1500f, accent=new Color(.59f,.92f,1f) },
            new WeaponDef { id="mini_uzi", name="MINI UZI", model="MiniUZI", damage=15, mag=32, fireInterval=.06f, reload=1.2f, spread=.078f, range=560f, accent=new Color(1f,.86f,.55f) }
        };
    }
}
