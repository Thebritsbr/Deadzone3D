# Converte os FBX da pasta Armas em OBJ leves pro jogo.
# Uso: abra o Blender > aba Scripting > Open > este arquivo > Run Script.
import bpy, os, shutil, unicodedata

RAIZ = r"C:\Users\pc\OneDrive\Desktop\DeadzoneAPS\Deadzone3D"
ENTRADA = os.path.join(RAIZ, "Armas")
SAIDA = os.path.join(RAIZ, "CSharp", "Assets", "Guns", "Models", "Novos")
MAX_TRIS = 20000

os.makedirs(SAIDA, exist_ok=True)

for skin in os.listdir(ENTRADA):
    pasta = os.path.join(ENTRADA, skin)
    if not os.path.isdir(pasta):
        continue
    fbx = [f for f in os.listdir(pasta) if f.lower().endswith(".fbx")]
    if not fbx:
        continue
    nome = unicodedata.normalize("NFKD", skin).encode("ascii", "ignore").decode().replace(" ", "_")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(pasta, fbx[0]))
    malhas = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    total = sum(len(p.vertices) - 2 for o in malhas for p in o.data.polygons)

    if total > MAX_TRIS:
        for o in malhas:
            bpy.context.view_layer.objects.active = o
            mod = o.modifiers.new("reduzir", "DECIMATE")
            mod.ratio = MAX_TRIS / total

    bpy.ops.wm.obj_export(filepath=os.path.join(SAIDA, nome + ".obj"),
                          apply_modifiers=True, export_triangulated_mesh=True,
                          export_materials=False)

    # copia a textura de cor com o mesmo nome do modelo
    for pasta_atual, _, arquivos in os.walk(pasta):
        for a in arquivos:
            if a.lower().endswith("_basecolor.jpg"):
                shutil.copy(os.path.join(pasta_atual, a), os.path.join(SAIDA, nome + ".jpg"))

    print(nome, "->", total, "triangulos antes da reducao")

print("Pronto:", SAIDA)
