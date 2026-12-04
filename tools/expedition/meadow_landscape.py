"""Tiled scenery for Dawn Meadow, positioned on the existing walk and water grid."""

ASSETS = (
    "stone-bridge", "wooden-landing", "tall-grass",
    "reeds", "river-stones", "ruin-wall",
    "lily-pads", "fallen-log", "cascade",
)

# Toạ độ là tâm ô. "stone-bridge" đánh dấu đầu tây của cầu đá có Gác Cổng.
PLACEMENTS = {
    "stone-bridge": [(40, 49)],
    "wooden-landing": [(34, 59), (14, 32), (79, 62), (100, 63)],
    "tall-grass": [(22, 43), (31, 44), (47, 55), (66, 54), (56, 24), (70, 18), (88, 57), (99, 53), (108, 66), (92, 31), (110, 27), (25, 12)],
    "reeds": [(9, 33), (15, 31), (37, 36), (45, 26), (43, 44), (88, 56), (90, 54), (98, 57), (99, 65), (108, 62), (80, 65), (88, 67),
              (74, 60), (92, 69), (101, 70), (73, 64)],
    "river-stones": [(11, 27), (42, 24), (38, 33), (43, 40), (41, 57), (44, 68), (52, 8), (84, 63)],
    "ruin-wall": [],
    "lily-pads": [(8, 29), (11, 30), (45, 17), (47, 18), (94, 55), (96, 56), (103, 64), (81, 67), (97, 69), (76, 62), (50, 13)],
    "fallen-log": [(33, 42), (47, 34), (72, 46), (106, 25), (68, 58), (28, 29)],
    "cascade": [(55, 4)],
}


def position_for(kind, x, y, width, height, grid, reserved):
    if kind == "stone-bridge":
        return x, y

    allowed = {"lily-pads": {5}, "cascade": {5}, "ruin-wall": {4},
               "reeds": {1, 2, 5}, "river-stones": {1, 2, 5}}.get(kind, {1, 2})
    shore = kind in {"wooden-landing", "reeds"}
    candidates = []
    for py in range(max(2, y - 14), min(height - 2, y + 15)):
        for px in range(max(2, x - 14), min(width - 2, x + 15)):
            index = py * width + px
            if (px, py) in reserved or grid[index] not in allowed:
                continue
            if shore and all(grid[index + delta] != 5 for delta in (-width, -1, 1, width)):
                continue
            candidates.append(((px - x)**2 + (py - y)**2, py, px))
    if not candidates:
        return None
    _, py, px = min(candidates)
    return px, py


def add_meadow_landscape(tiled, previous=None):
    # Thay lớp của mình khi xuất lại, giữ mã số của các lớp Tiled khác.
    layers = tiled["layers"]
    existing = next((layer for layer in layers if layer["name"] == "landscape"), previous)
    if existing is None:
        existing = {"name": "landscape", "type": "objectgroup", "visible": True, "opacity": 1, "objects": []}
    if existing not in layers:
        existing["id"] = tiled["nextlayerid"]
        existing["objects"] = []
        layers.append(existing)
        tiled["nextlayerid"] += 1

    old_ids = {obj["name"]: obj["id"] for obj in existing["objects"]}
    width, height = tiled["width"], tiled["height"]
    grid = layers[0]["data"]
    tile_w, tile_h = tiled["tilewidth"], tiled["tileheight"]
    reserved = {(int(obj["x"] // tile_w), int(obj["y"] // tile_h))
                for layer in layers if layer["name"] in {"landmarks", "traversal", "occluders"}
                for obj in layer["objects"]}
    objects = []
    # PLACEMENTS ghi theo lưới cũ 120×76; đợt 013 giãn bản đồ nên đổi sang ô mới (ô giữa vùng ô cũ)
    sx, sy = width / 120, height / 76
    for kind, points in PLACEMENTS.items():
        for x, y in points:
            name = f"{kind}-{x}-{y}"
            nx, ny = int((x + .5) * sx), int((y + .5) * sy)
            position = position_for(kind, nx, ny, width, height, grid, reserved)
            if position is None:
                continue
            reserved.add(position)
            px, py = position
            object_id = old_ids.get(name)
            if object_id is None:
                object_id = tiled["nextobjectid"]
                tiled["nextobjectid"] += 1
            objects.append({"id": object_id, "name": name, "type": kind, "point": True,
                            "x": px * tile_w + tile_w // 2, "y": py * tile_h + tile_h // 2, "visible": True})
    existing["objects"] = objects
