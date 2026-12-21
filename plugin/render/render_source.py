#!/usr/bin/env python3
"""Render one authorized source into the demo viewer's JSON payload.

Two readers, one payload shape:

* ``warpx_plotfile`` — a real AMReX plotfile directory written by WarpX. The
  field is sliced at the requested constant-coordinate plane with VTK's
  ``vtkAMReXGridReader`` (the AMReX/BoxLib reader, same code ParaView uses).
* ``gpt_gdf`` — a real GPT binary GDF with a ``position`` (screen) group, read
  with easygdf. Points are projected onto the screen's local x-y plane.

Nothing outside the given path is read, and every failure is reported as a
JSON object with a stable ``code`` instead of a traceback, so the Host can turn
it into a typed tool error without leaking local paths.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys


def fail(code: str, message: str) -> dict:
    return {"ok": False, "error": {"code": code, "message": message}}


def read_plotfile_meta(path: str) -> dict:
    header = os.path.join(path, "Header")
    if not os.path.isfile(header):
        return {}
    with open(header, "r", encoding="utf-8", errors="replace") as fh:
        lines = [line.strip() for line in fh.read().splitlines()]
    meta: dict = {}
    try:
        nvar = int(lines[1])
        meta["variables"] = lines[2:2 + nvar]
        rest = lines[2 + nvar:]
        meta["space_dim"] = int(rest[0])
        meta["time"] = float(rest[1])
    except (IndexError, ValueError):
        pass
    warpx_header = os.path.join(path, "WarpXHeader")
    if os.path.isfile(warpx_header):
        with open(warpx_header, "r", encoding="utf-8", errors="replace") as fh:
            meta["producer"] = f"WarpX plotfile ({fh.readline().strip()})"
    return meta


def _grid_blocks(reader):
    amr = reader.GetOutputDataObject(0)
    blocks = []
    it = amr.NewIterator()
    it.InitTraversal()
    while not it.IsDoneWithTraversal():
        block = it.GetCurrentDataObject()
        if block is not None and block.GetNumberOfCells() > 0:
            blocks.append(block)
        it.GoToNextItem()
    return blocks


def render_warpx(path, field, plane, position):
    import vtk
    from vtk.util.numpy_support import vtk_to_numpy
    import numpy as np

    if not os.path.isdir(path):
        return fail("SOURCE_UNAVAILABLE", "The WarpX plotfile directory is unavailable.")
    meta = read_plotfile_meta(path)
    variables = meta.get("variables") or []
    if field not in variables:
        return fail(
            "FIELD_NOT_FOUND",
            f"The plotfile has no field {field!r}; available fields: {', '.join(variables) or 'none'}.",
        )

    reader = vtk.vtkAMReXGridReader()
    reader.SetFileName(path)
    # VTK 9.7 defaults every cell array to disabled; the reader silently drops
    # all field data unless the requested array is switched on explicitly.
    reader.UpdateInformation()
    names = [reader.GetCellArrayName(i) for i in range(reader.GetNumberOfCellArrays())]
    if field in names:
        reader.SetCellArrayStatus(field, 1)
    else:
        reader.EnableAllCellArrays()
    reader.Update()
    blocks = _grid_blocks(reader)
    if not blocks:
        return fail("SOURCE_UNAVAILABLE", "The plotfile contains no grid blocks.")

    axes = {"x": 0, "y": 1, "z": 2}
    if plane not in axes:
        return fail("PLANE_INVALID", "plane must be one of x, y, z.")
    normal = axes[plane]

    filled = []
    lo_idx = [math.inf] * 3
    hi_idx = [-math.inf] * 3
    origin = None
    spacing = None
    for block in blocks:
        ext = block.GetExtent()
        if origin is None:
            spacing = block.GetSpacing()
            bounds = block.GetBounds()
            # Cell-centered AMReX data: the block extent is in cell indices, so
            # the physical origin of index 0 is the block's lower bound minus
            # the block's own index offset.
            origin = [bounds[2 * a] - spacing[a] * ext[2 * a] for a in range(3)]
        filled.append((block, ext))
        for axis in range(3):
            lo_idx[axis] = min(lo_idx[axis], ext[2 * axis])
            hi_idx[axis] = max(hi_idx[axis], ext[2 * axis + 1])

    # Number of cells along an axis is hi - lo (inclusive extent of cells).
    dims = [int(hi_idx[a] - lo_idx[a]) for a in range(3)]
    values = np.full(dims, np.nan, dtype=float)
    for block, ext in filled:
        arr = block.GetCellData().GetArray(field)
        if arr is None:
            return fail("FIELD_NOT_FOUND", f"The block has no array {field!r}.")
        a = vtk_to_numpy(arr).reshape(-1, order="F")
        shape = [ext[2 * i + 1] - ext[2 * i] for i in range(3)]
        a = a.reshape(shape, order="F")
        sl = tuple(slice(ext[2 * i] - lo_idx[i], ext[2 * i] - lo_idx[i] + shape[i]) for i in range(3))
        values[sl] = a

    extent = []
    for a in range(3):
        extent.append(origin[a] + spacing[a] * lo_idx[a])
        extent.append(origin[a] + spacing[a] * hi_idx[a])
    axis_index = int(round((position - extent[2 * normal]) / spacing[normal] - 0.5))
    if axis_index < 0 or axis_index >= dims[normal]:
        return fail(
            "PLANE_OUT_OF_RANGE",
            f"The requested {plane} = {position:g} m plane is outside "
            f"[{extent[2 * normal]:.6g}, {extent[2 * normal + 1]:.6g}] m.",
        )
    actual = extent[2 * normal] + spacing[normal] * (axis_index + 0.5)

    in_plane = [a for a in range(3) if a != normal]
    slice_values = np.take(values, axis_index, axis=normal).T  # rows = in_plane[1]
    finite = slice_values[np.isfinite(slice_values)]
    if finite.size == 0:
        return fail("SLICE_EMPTY", "The slice contains no finite field values.")

    return {
        "ok": True,
        "model": "grid",
        "title": f"{field} slice, {plane} = {actual:.3g} m",
        "field": field,
        "unit": "V/m",
        "plane": {"axis": plane, "value": actual, "requested": position},
        "axis": {
            "horizontal": "xz"[0] if normal == 1 else ("x" if in_plane[0] == 0 else "y"),
            "vertical": "z" if in_plane[1] == 2 else ("y" if in_plane[1] == 1 else "x"),
            "horizontal_unit": "m",
            "vertical_unit": "m",
        },
        "extent": [extent[2 * in_plane[0]], extent[2 * in_plane[0] + 1],
                   extent[2 * in_plane[1]], extent[2 * in_plane[1] + 1]],
        "shape": [int(slice_values.shape[0]), int(slice_values.shape[1])],
        "range": [float(finite.min()), float(finite.max())],
        "time": meta.get("time"),
        "producer": meta.get("producer"),
        "values": [[None if not math.isfinite(v) else round(float(v), 6) for v in row] for row in slice_values],
        "readings": {
            "field_min": float(finite.min()),
            "field_max": float(finite.max()),
            "cells": int(slice_values.size),
            "time_s": meta.get("time"),
            "variables": variables,
        },
    }


def render_gpt(path, screen_ref):
    if not os.path.isfile(path):
        return fail("SOURCE_UNAVAILABLE", "The GPT GDF file is unavailable.")
    try:
        import easygdf
        import numpy as np
    except ImportError:
        return fail("READER_UNAVAILABLE", "The GDF reader (easygdf) is not installed.")

    data = easygdf.load(path)
    screens = [b for b in data.get("blocks", []) if b.get("name") == "position"]
    if not screens:
        return fail("SCREEN_NOT_FOUND", "The GDF has no screen ('position') group.")
    if len(screens) > 1:
        return fail(
            "SCREEN_AMBIGUOUS",
            f"The GDF has {len(screens)} screens; this demo reads a single-screen file.",
        )
    # The logical reference is screen-01; the GDF's own group name is reported too.
    group_name = screens[0].get("name", "position")
    if screen_ref not in (None, "", "screen-01", group_name):
        return fail(
            "SCREEN_NOT_FOUND",
            f"The GDF contains one screen, addressed as screen-01 (group {group_name!r}).",
        )

    screen = screens[0]
    columns = {c["name"]: np.asarray(c["value"]) for c in (screen.get("children") or [])}
    for required in ("x", "y"):
        if required not in columns:
            return fail("SCREEN_INCOMPLETE", f"The screen has no {required!r} column.")

    x = columns["x"]
    y = columns["y"]
    if x.shape != y.shape:
        return fail("SCREEN_INCOMPLETE", "The screen x and y columns have different lengths.")
    if x.size == 0:
        return fail("SCREEN_EMPTY", "The screen contains no particle records.")

    finite = np.isfinite(x) & np.isfinite(y)
    excluded = int((~finite).sum())
    xs = x[finite]
    ys = y[finite]

    return {
        "ok": True,
        "model": "points",
        "title": f"Screen spot at z = {float(screen['value']):.6g} m",
        "unit": "um",
        "screen": {"ref": "screen-01", "group": group_name, "position_m": float(screen["value"])},
        "axis": {"horizontal": "x", "vertical": "y", "horizontal_unit": "um", "vertical_unit": "um"},
        "points": [[round(float(a) * 1e6, 3), round(float(b) * 1e6, 3)] for a, b in zip(xs, ys)],
        "counts": {"valid": int(xs.size), "excluded": excluded, "total": int(x.size)},
        "range": [float(xs.min()) * 1e6, float(xs.max()) * 1e6, float(ys.min()) * 1e6, float(ys.max()) * 1e6],
        "producer": "GPT " + ".".join(str(v) for v in (data.get("creator_version") or [])),
        "readings": {
            "valid_records": int(xs.size),
            "excluded_records": excluded,
            "screen_z_m": float(screen["value"]),
            "x_min_um": float(xs.min()) * 1e6,
            "x_max_um": float(xs.max()) * 1e6,
            "y_min_um": float(ys.min()) * 1e6,
            "y_max_um": float(ys.max()) * 1e6,
        },
    }


def main(argv):
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", required=True, choices=["warpx_plotfile", "gpt_gdf"])
    parser.add_argument("--path", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--field", default="Ez")
    parser.add_argument("--plane", default="y")
    parser.add_argument("--position", type=float, default=0.0)
    parser.add_argument("--screen", default="")
    args = parser.parse_args(argv)

    try:
        if args.kind == "warpx_plotfile":
            payload = render_warpx(os.path.realpath(args.path), args.field, args.plane, args.position)
        else:
            payload = render_gpt(os.path.realpath(args.path), args.screen)
    except Exception as exc:  # noqa: BLE001 - reported, not printed as a traceback
        payload = fail("READER_FAILED", f"{type(exc).__name__}: {exc}")

    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, allow_nan=False)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
