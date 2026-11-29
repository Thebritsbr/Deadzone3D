# Deadzone3D — Unity Edition (C#)

Projeto Unity com arena 3D em primeira pessoa, modelos `.obj` reais, cinco armas, zona de treinamento com bots, HUD e cliente online.

## Requisitos

- **Unity 6 LTS (6000.x)** com **Windows Build Support (IL2CPP ou Mono)**
- Conta Unity (login no Hub para licença pessoal gratuita)
- ~20 GB livres em disco para Editor + projeto + build

## Como abrir

1. Instale o **Unity Hub** e o **Unity 6 LTS** com o módulo **Windows Build Support**.
2. No Hub: **Add → Add project from disk** e selecione esta pasta `Unity`.
3. Abra o projeto. O Unity vai gerar `ProjectSettings/` e `Library/` automaticamente.
4. Abra a cena `Assets/Scenes/SampleScene.unity` (ou qualquer cena vazia) e dê **Play**.
   - O script `DZBoot` cria o jogador, câmera, arena, armas e HUD automaticamente.
   - Não é necessário montar a cena manualmente.

## Modelos

- `Assets/Resources/Models/Weapons/*.obj` — Glock, MP40, AK-47, AWM, Mini UZI
- `Assets/Resources/Models/Characters/character.obj` — personagem usado pelos bots
- Configuração de importação sugerida para os `.obj`:
  - **Scale Factor**: 1
  - **Convert Units**: off
  - **Normals**: Import
  - **Material Import**: None (o código cria materiais em runtime)

## Controles

| Tecla | Ação |
|---|---|
| WASD | mover |
| Mouse | olhar |
| Botão esquerdo | atirar |
| Botão direito | mira (ADS) |
| R | recarregar |
| Shift | correr |
| ALT | travar/destravar mouse |
| Botão TRAINING (HUD) | liga bots somente na zona de treinamento |
| Botão WEAPONS (HUD) | abre janela para escolher arma |

## Sistemas

- `DZBoot` — inicialização automática do jogo.
- `DZFirstPersonController` — movemento FPS e mouse lock.
- `DZWeaponController` — armas, recursive fire, reload, viewmodel com recoil, muzzle flash.
- `DZArena` — mapa 3D e bots da zona de treinamento.
- `DZHUD` — interface (Canvas) com HP, munição, kills, botões e janela de armas.
- `DZOnline` — ligação com `https://deadzone2d.onrender.com` (fila, estado, tiros).

## Build Windows

1. **File → Build Settings → PC, Mac & Linux Standalone → Windows → Switch Platform**
2. **Player Settings**: product name `Deadzone3D`, company `Lume Studio INC`
3. **Build** para uma pasta `Builds/Windows/Deadzone3D.exe`
4. O instalador Inno Setup pode apontar para essa pasta.

## Notas

- O login Google do PC continua no antigo casco C#/WinForms; esta versão Unity usa sessão online por token (`DZOnline.SetSession`).
- O backend permanece em `Deadzone3D/server.mjs` no repositório.
