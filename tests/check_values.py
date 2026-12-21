"""Cross-check the renderer against the raw AMReX plotfile bytes.

The renderer goes through vtkAMReXGridReader; this script ignores VTK and reads
``Level_0/Cell_D_00000`` directly (component-major, Fortran-ordered doubles after
the fab header), then compares the y = 0 slice of Ez cell by cell.

    .tools/envs/demo/bin/python tests/check_values.py

Exits 0 on PASS or SKIP, 1 on FAIL. SKIP means the plotfile is not present
(``runs/`` is git-ignored), regenerate it with samples/warpx-slice/make_inputs.py.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parent.parent
PLOTFILE = REPO / "runs" / "warpx-demo" / "diags" / "field000001"
FIELD = "Ez"
VARIABLES = ["Ex", "Ey", "Ez"]
OUT = REPO / "runs" / "scratch" / "values-check.json"


def raw_slice(nx: int, ny: int, nz: int) -> np.ndarray:
    """Return the j = ny // 2 cut of the requested field as [z][x]."""
    component = VARIABLES.index(FIELD)
    cells = nx * ny * nz
    path = PLOTFILE / "Level_0" / "Cell_D_00000"
    buf = path.read_bytes()
    offset = len(buf) - len(VARIABLES) * cells * 8
    data = np.frombuffer(buf, dtype="<f8", count=len(VARIABLES) * cells, offset=offset)
    field = data[component * cells : (component + 1) * cells].reshape((nx, ny, nz), order="F")
    return field[:, ny // 2, :].T


def main() -> int:
    if not PLOTFILE.is_dir():
        print("SKIP  no plotfile at runs/warpx-demo/diags/field000001 (see samples/warpx-slice/README)")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            sys.executable,
            str(REPO / "plugin" / "render" / "render_source.py"),
            "--kind", "warpx_plotfile", "--path", str(PLOTFILE),
            "--field", FIELD, "--plane", "y", "--position", "0", "--out", str(OUT),
        ],
        check=True,
    )
    payload = json.loads(OUT.read_text())
    if not payload.get("ok"):
        print(f"FAIL  renderer refused the plotfile: {payload}")
        return 1

    values = np.array(payload["values"], dtype=float)
    nx, ny, nz = 96, 96, 96
    expected = raw_slice(nx, ny, nz)
    if values.shape != expected.shape:
        print(f"FAIL  shape {values.shape} != {expected.shape}")
        return 1

    diff = np.abs(values - expected).max()
    # payload rounds to 6 decimals, so the tolerance is that rounding, not physics
    ok = diff <= 1e-5
    print(f"     slice {values.shape[0]}x{values.shape[1]}, Ez in "
          f"[{expected.min():.6e}, {expected.max():.6e}] V/m")
    print(f"     max |vtk slice - raw plotfile| = {diff:.3e}")
    if not ok:
        print("FAIL  renderer and raw plotfile disagree")
        return 1
    print("PASS  renderer slice equals the raw plotfile cell for cell")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
