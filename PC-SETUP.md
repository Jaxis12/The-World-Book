# Setting up local art generation (instructions for Claude Code on the owner's Windows PC)

The owner will paste: **"Read PC-SETUP.md in this repo and set everything up."** Work through the steps
in order, from the repo root. These notes are written for Claude Code; another coding agent (Codex) can
follow them the same way. Tell the owner what you're about to download or install
(with sizes) before you do it, and stop and ask whenever a step says so or something fails in a way
these notes don't cover. Background on the project is in `AGENTS.md` and `LOCAL-GENERATION.md`.

You'll need permission to use the network and to write outside the repo (ComfyUI lives in
`C:\ComfyUI`). The owner approves those when you ask.

**Shell:** the blocks below are PowerShell. If your shell tool is Git Bash (Claude Code's default on
Windows), run each block through `powershell.exe -NoProfile -Command '...'` or save it as a `.ps1` file in
your scratch folder and run it with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <file>`.

**Long downloads:** the Flux model is about 17 GB and takes longer than a single command is allowed to
run. Start big downloads in the background, check the file size every few minutes, and tell the owner
how far along it is. `curl -C -` resumes a download that was cut off.

Don't change Windows settings, drivers, BIOS or hardware, don't put tokens or passwords in any file in
the repo, and don't approve, push or publish art: that's the owner's call.

## 1. Check what's here

```powershell
git pull --ff-only
python --version            # need 3.10 or newer
nvidia-smi --query-gpu=name,driver_version,memory.total,pcie.link.gen.max,pcie.link.width.current,pcie.link.width.max --format=csv
Get-PSDrive C | Select-Object Used,Free
```

- No Python, or older than 3.10: ask the owner before installing it (`winget install -e --id Python.Python.3.12`), then open a new terminal.
- `nvidia-smi` fails or shows no RTX card: stop and tell the owner (driver problem).
- Report the PCIe link width. The owner knows it currently shows x4 instead of x16 (a seating or slot
  issue on their list); it only slows model loading a little, so carry on.
- Need about 30 GB free on the drive for ComfyUI and the models.

## 2. Python packages for the World Book scripts

```powershell
python -m pip install --upgrade numpy pillow
python .claude/skills/world-book/scripts/wb.py status
```

`status` should print how many creatures have art. If it fails, fix that before going on.

## 3. ComfyUI (skip if the owner already has it; ask where it is and use that folder)

```powershell
winget install -e --id 7zip.7zip            # only if 7-Zip isn't installed
New-Item -ItemType Directory -Force C:\ComfyUI | Out-Null
curl.exe -L -o C:\ComfyUI\comfyui.7z https://github.com/comfyanonymous/ComfyUI/releases/latest/download/ComfyUI_windows_portable_nvidia.7z
& "C:\Program Files\7-Zip\7z.exe" x C:\ComfyUI\comfyui.7z -oC:\ComfyUI -y
Remove-Item C:\ComfyUI\comfyui.7z
```

If the download link 404s, open <https://github.com/comfyanonymous/ComfyUI/releases>, find the newest
Windows portable build for NVIDIA, and use its link. The result should be
`C:\ComfyUI\ComfyUI_windows_portable\` containing `python_embeded\` and `ComfyUI\main.py`. Below,
`$C` means that folder:

```powershell
$C = "C:\ComfyUI\ComfyUI_windows_portable"
```

## 4. Models (about 18 GB for Flux; SDXL optional, about 7 GB more)

Downloads resume if interrupted (`-C -`). Tell the owner the sizes first.

```powershell
$M = "$C\ComfyUI\models"
curl.exe -L -C - -o "$M\checkpoints\flux1-dev-fp8.safetensors" https://huggingface.co/Comfy-Org/flux1-dev/resolve/main/flux1-dev-fp8.safetensors

# the pixel-art LoRA: find its .safetensors file name, then download it
$files = (Invoke-RestMethod https://huggingface.co/api/models/UmeAiRT/FLUX.1-dev-LoRA-Modern_Pixel_art).siblings.rfilename | Where-Object { $_ -like "*.safetensors" }
$files
$lora = $files | Select-Object -First 1
curl.exe -L -C - -o "$M\loras\$(Split-Path $lora -Leaf)" "https://huggingface.co/UmeAiRT/FLUX.1-dev-LoRA-Modern_Pixel_art/resolve/main/$lora"

# optional, the faster SDXL profile:
curl.exe -L -C - -o "$M\checkpoints\sd_xl_base_1.0.safetensors" https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors
curl.exe -L -C - -o "$M\loras\pixel-art-xl.safetensors" https://huggingface.co/nerijs/pixel-art-xl/resolve/main/pixel-art-xl.safetensors
```

Check each file is the expected size (Flux checkpoint about 17 GB; a LoRA tens to hundreds of MB). A
file of a few KB is an error page: if Hugging Face answered 401 or 403, the model needs the owner to log
in on huggingface.co and accept its licence. Ask them to do that and make a read-only access token, and to
set it in this terminal themselves (`$env:HF_TOKEN = "..."`). Then repeat the download with
`-H "Authorization: Bearer $env:HF_TOKEN"` added. Never write the token to a file.

## 5. Point the World Book at ComfyUI

Save the ComfyUI folder in `art/generator.json` so `wb.py generate` can start ComfyUI by itself:

```powershell
python .claude/skills/world-book/scripts/wb.py genconfig --comfyui-dir $C
```

If the owner uses the ComfyUI Desktop app instead, leave `comfyui_dir` empty and make sure it's running
(the script finds it on port 8188 or 8000).

## 6. Start ComfyUI and check it

```powershell
Start-Process -FilePath "$C\python_embeded\python.exe" -ArgumentList "-s","ComfyUI\main.py","--windows-standalone-build","--disable-auto-launch" -WorkingDirectory $C
# wait until it answers (first start can take a minute or two)
for ($i = 0; $i -lt 90; $i++) { try { Invoke-RestMethod http://127.0.0.1:8188/system_stats | Out-Null; "ComfyUI is up"; break } catch { Start-Sleep 2 } }
```

If its window shows a CUDA error such as "no kernel image is available" (an older build without
RTX 50-series support), run `$C\update\update_comfyui_and_python_dependencies.bat` and start it again.

## 7. Test run

```powershell
python .claude/skills/world-book/scripts/wb.py generate --limit 3
```

This draws 3 creatures with 4 tries each and puts them up for review. Report to the owner:
- the seconds per image it printed and its estimate for the full queue,
- anything it printed as `CHECK:` or `!`,
- where to look: `art/review/PENDING.md` (Open Preview in VS Code).

If it says a model or LoRA isn't found, check the file names in `$M\checkpoints` and `$M\loras` and set
them with `wb.py genconfig --set flux.checkpoint=<file> flux.lora=<file>`. If images are slow
because memory is short, try `--profile sdxl`.

Leave the 3 test minis pending: the owner decides whether to approve them.

## 8. Tell the owner how to run it

- **Research first (daytime, optional but better art):** "Research every creature in the art queue that
  has no description yet. Don't generate images." (see `AGENTS.md`), then commit and push.
- **Overnight:** double-click `overnight.bat` in the repo folder. It pulls the latest repo, starts
  ComfyUI if needed, keeps the PC awake while it works, and draws the whole queue. If it stops, running it
  again carries on where it left off.
- **Morning:** review `art/review/PENDING.md`, then approve, pick or reject (see `AGENTS.md`), commit, push.
