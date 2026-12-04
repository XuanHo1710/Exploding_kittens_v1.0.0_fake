"""Bảng màu riêng của 14 khu con: lấy bảng của vùng gốc rồi thay các dải nền, cây, đá để mỗi khu có sắc riêng.

Ví dụ (từ gốc repo, xem dải màu sau khi thay):
    python3 tools/expedition/map_zone_skins.py --skin dg_forge --out server/tmp/agent8/skin.png
"""

from __future__ import annotations

import argparse

import numpy as np

from map_palettes import THEMES, C, R, _soften

THEME_OF = {"meadow_gold": "meadow", "snow_glacier": "snow", "desert_dusk": "desert", "abyss_wreck": "underwater", "volcano_ash": "volcano", "night_garden": "night", "aurora_echo": "aurora",
            "dg_root": "meadow", "dg_post": "snow", "dg_royal": "desert", "dg_hull": "underwater", "dg_forge": "volcano", "dg_burrow": "night", "dg_bell": "aurora"}

SKINS: dict[str, dict] = {
    # ---- vùng hoang
    "meadow_gold": dict(
        ground=R("#5c5020", "#766828", "#928232", "#ac9a40", "#c4b254", "#d8c86e", "#ecde94"),
        ground1=R("#4a5a26", "#60702e", "#7a8838", "#94a046", "#aeb65a", "#c8cc78"),
        ground2=R("#7c4e22", "#98642c", "#b27c3a", "#c8944c", "#dcac64", "#eec686"),
        floor=R("#241c14", "#36291a", "#4a3820", "#604a28", "#765c32", "#8e7240"),
        tall=R("#6a4c14", "#8c661c", "#ae8228", "#cca03a", "#e2bc56", "#f2d67c", "#fceaa8"),
        field=R("#5c4420", "#78592a", "#967236", "#b08a46", "#c8a45a", "#dcbc76"),
        leaf=R("#4a1e10", "#6e3016", "#94461c", "#b86226", "#d88436", "#eca852", "#f8cc7e"),
        leaf2=R("#5a3c10", "#7c5616", "#a0741e", "#c0942c", "#dab444", "#eed06a", "#fae89a"),
        leaf3=R("#2c3a1c", "#3e5024", "#54682c", "#6e8238", "#8a9c48", "#a8b662", "#c6ce88"),
        water=R("#16385c", "#1e4e76", "#2a6690", "#3a80a6", "#529abc", "#76b6d0", "#a8d4e4", "#e8f6fa"),
        flowers=C("#fae27a", "#f09048", "#ffffff", "#d85a3c", "#c8a0e0")),
    "snow_glacier": dict(
        ground=R("#6484b4", "#7c9cc8", "#98b6d9", "#b4cde7", "#cfe1f2", "#e6f2fa", "#ffffff"),
        ground1=R("#5c80a6", "#7698ba", "#92b2ce", "#b0cade", "#cfe0ec", "#e8f2f8"),
        ground2=R("#5a92b4", "#74aac6", "#90c0d6", "#aed4e4", "#cde6f0", "#eaf6fa"),
        floor=R("#24405c", "#305070", "#406486", "#567c9c", "#7096b2", "#8eb0c6"),
        ice=R("#2c6ca6", "#4488bc", "#62a4d0", "#86c0e2", "#aad8f0", "#cdebf8", "#ecf9fd", "#ffffff"),
        leaf=R("#0a2632", "#10363e", "#184a4c", "#24605c", "#36786e", "#529284", "#80b0a2"),
        leaf2=R("#12304a", "#1c425e", "#2a5874", "#3e708a", "#588a9e", "#7ca6b4", "#a8c6cc"),
        water=R("#06204a", "#0a2f66", "#104484", "#1a5ca2", "#2e7abc", "#529cd2", "#8cc4e6", "#dcf2fc"),
        path=R("#4a4e60", "#626674", "#7c7e88", "#96969c", "#aeacae", "#c4c0be", "#dcd8d2")),
    "desert_dusk": dict(
        ground=R("#8a4e3c", "#a66248", "#be7856", "#d29066", "#e2a87c", "#eec098", "#f8dabc"),
        ground1=R("#4c4e2c", "#62643a", "#7c7c48", "#969458", "#b0ac6c", "#cac48a"),
        ground2=R("#743c38", "#8c4e42", "#a4624e", "#ba785e", "#ce9072", "#e0aa8c"),
        floor=R("#4e2436", "#62303e", "#784048", "#8e5454", "#a46a62", "#ba8274"),
        cliff=R("#2a1430", "#40203e", "#5a3048", "#784452", "#965c5c", "#b4786a", "#d09a82", "#ecc2a2"),
        plaza=R("#4a2e38", "#664246", "#825854", "#9c7064", "#b48a78", "#caa692", "#e2c6b0"),
        path=R("#6a3e36", "#865242", "#a06a52", "#b68264", "#ca9c7a", "#dcb696", "#eed2b6"),
        stone=R("#42283a", "#5c3c48", "#785456", "#947066", "#ae8c7a", "#c6a892", "#dec4ae", "#f2e0cc"),
        tall=R("#54482a", "#706234", "#8e7c42", "#aa9654", "#c4b06c", "#dcca8e", "#f0e4b8"),
        water=R("#123a5c", "#1a5076", "#266a8e", "#3684a2", "#529eb4", "#7abac6", "#aed8da", "#eaf6f4")),
    "abyss_wreck": dict(
        ground=R("#1a3a44", "#244c54", "#306064", "#407672", "#568c80", "#74a492", "#98bea8"),
        ground1=R("#2a3a3c", "#3a4e4c", "#4e645c", "#647c6e", "#7e9484", "#9cae9c"),
        ground2=R("#14384a", "#1e4c60", "#2a6274", "#3a7886", "#548e96", "#74a6a8"),
        floor=R("#0e2430", "#16323e", "#20424c", "#2c545a", "#3c686a", "#507e7c"),
        cliff=R("#141a30", "#202a42", "#2e3c56", "#40526c", "#566a82", "#708498", "#90a2b0", "#b8c6cc"),
        tall=R("#1c3414", "#2a4c1e", "#3c662a", "#54823a", "#729e4e", "#96ba6a", "#c0d694"),
        plank=R("#2a1c1a", "#412c24", "#5a4030", "#74563e", "#8e6e50", "#a88868", "#c4a686"),
        stone=R("#22343e", "#304650", "#425a64", "#587078", "#72888c", "#90a4a4", "#b4c4c0", "#dae4dc"),
        path=R("#4a5450", "#626c64", "#7c867a", "#98a090", "#b2b8a6", "#ccd0be", "#e6e6d8"),
        shore=R("#1c4454", "#285666", "#386a78", "#4c808a", "#66989c", "#86b2b0")),
    "volcano_ash": dict(
        ground=R("#38343a", "#4a464a", "#5e5a5c", "#74706e", "#8a8682", "#a29e98", "#bcb8b0"),
        ground1=R("#2c282c", "#3c363a", "#4e484a", "#645c5c", "#7a7270", "#928a86"),
        ground2=R("#443632", "#58463e", "#6e584c", "#866e5e", "#9e8672", "#b69e8a"),
        floor=R("#1a181e", "#26242a", "#343238", "#444248", "#56545a", "#6a686e"),
        field=R("#2a2224", "#3a3030", "#4e403c", "#64524a", "#7c685c", "#968072"),
        tall=R("#3a2c24", "#54402e", "#70583a", "#8e744c", "#ac9264", "#c8b084", "#e2d0ac"),
        path=R("#5a4e48", "#726660", "#8c8078", "#a69a90", "#bcb2a6", "#d0c8bc", "#e4ded4"),
        leaf=R("#1a1418", "#2a2022", "#3c2e2c", "#523f38", "#6a5448", "#866e5e"),
        cliff=R("#1a161c", "#28222a", "#38323a", "#4c444c", "#625a60", "#7a7274", "#96908e", "#b8b2ae")),
    "night_garden": dict(
        ground=R("#16342e", "#1e463a", "#285a46", "#347052", "#468662", "#609e78", "#86ba96"),
        ground1=R("#2c3450", "#3a4464", "#4c587a", "#627090", "#7c8aa6", "#9aa6bc"),
        ground2=R("#22443a", "#2e5846", "#3e6e52", "#528662", "#6c9e76", "#8eb892"),
        floor=R("#0a2024", "#102c2e", "#183a38", "#224a44", "#2e5c52", "#3e7062"),
        plaza=R("#3c3450", "#524868", "#6a5e80", "#827698", "#9a90ae", "#b4acc4", "#d2ccdc"),
        leaf=R("#0c2a2c", "#123e3a", "#1a5446", "#266c54", "#3a8664", "#58a078", "#86bc94"),
        leaf2=R("#301c50", "#442a6c", "#5c3c86", "#7852a0", "#966eb8", "#b692cc", "#d8bce2"),
        leaf3=R("#24401c", "#345624", "#48702e", "#628a3c", "#80a450", "#a2be6c", "#cada96"),
        blossom=R("#6c2450", "#8e3468", "#b04a82", "#cc6a9c", "#e292b8", "#f4c0d6"),
        water=R("#0a1e48", "#102c60", "#183e78", "#245490", "#386ea6", "#568cbc", "#82b0d2", "#c8e2f2"),
        cliff=R("#221a34", "#322848", "#463a5e", "#5c5074", "#74688a", "#9084a2", "#aea4ba", "#d0c8d4"),
        flowers=C("#e8ff8a", "#ffd0f0", "#a8e8ff", "#fff0a0")),
    "aurora_echo": dict(
        ground=R("#5c84a8", "#749cbc", "#90b4ce", "#aecbdd", "#cbe0ea", "#e4f1f5", "#fafeff"),
        ground1=R("#5a6eaa", "#7286bc", "#8ea0cd", "#acbcdd", "#cad6ea", "#e6eef6"),
        ground2=R("#8a6cae", "#a286c0", "#baa2d0", "#d0bee0", "#e4d8ee", "#f6f0fa"),
        tall=R("#34507c", "#466a94", "#5e86ac", "#7ea4c2", "#a4c2d6", "#cce0ea", "#f2fafc"),
        leaf=R("#1c2c5c", "#284070", "#385884", "#4e7498", "#6e92ac", "#96b4c2", "#c6d8dc"),
        leaf3=R("#54347c", "#704a98", "#8e66b2", "#ac88c8", "#caaedc", "#e8d6f0"),
        blossom=R("#8a4470", "#aa5e88", "#c87ea0", "#e0a2ba", "#f2c8d6", "#fff0f4"),
        void=R("#06142c", "#0a1f3c", "#102c50", "#183c66", "#244e7c", "#346494", "#4c7eac", "#74a2c8"),
        under=R("#1c2450", "#283468", "#384880", "#4c6098", "#667cae", "#8498c2", "#a8b6d6", "#d0d8e8"),
        cliff=R("#26345c", "#364a76", "#4a6290", "#647ea8", "#849cbe", "#a6bad2", "#c8d6e4", "#ecf4f8"),
        plank=R("#4a2c68", "#664284", "#845ea0", "#a27eba", "#c0a2d2", "#dcc8e6", "#f6ecfa"),
        accent=R("#4c2c8c", "#7848b8", "#aa6cdc", "#dc9cf4", "#fbdcff"),
        flowers=C("#ffffff", "#ffd8a0", "#c8b0ff", "#a0f0ff")),
    # ---- hầm: ground = sàn chính, plaza = sàn trang trọng, ground2 = sàn thô, ground1 = sàn riêng, cliff = mặt tường, stone = chóp tường, under = khối tối,
    #      field = mảng phủ (cát, rơm, tro), rose = thảm, moss = rêu
    "dg_root": dict(
        ground=R("#3a3430", "#4e463e", "#645a4e", "#7a6e5e", "#908472", "#a69a86", "#bcb29e"),
        plaza=R("#3c3a30", "#54503e", "#6c684e", "#868060", "#9e9874", "#b6b08c", "#d0caa8"),
        ground2=R("#3a2a1e", "#4e3826", "#644a32", "#7a5e40", "#907250", "#a68864"),
        ground1=R("#42291a", "#5a3a22", "#744e2e", "#8e643c", "#a67c4e", "#be9664", "#d4b080"),
        cliff=R("#2a1e18", "#3e2c22", "#54402e", "#6c543e", "#846a50", "#9c8264", "#b49c7c", "#ccb898"),
        under=R("#0c0a0c", "#141012", "#1e1816", "#2a201c", "#382a22", "#48362a", "#5a4636"),
        stone=R("#2e2822", "#443a30", "#5c5040", "#766852", "#908066", "#aa9a7c", "#c4b694", "#dcd0b0"),
        field=R("#6a4c18", "#8a6622", "#aa8230", "#c69e44", "#dcb85e", "#eed084"),
        moss=R("#26321a", "#344422", "#46582c", "#5a6e38", "#748848", "#94a460"),
        water=R("#0a2024", "#103034", "#184446", "#245c5a", "#36766e", "#549284", "#82b29e", "#c6dec8"),
        rose=R("#5a2420", "#763428", "#924832", "#ac603e", "#c27c52", "#d69c70")),
    "dg_post": dict(
        ground=R("#34445c", "#465872", "#5a6e88", "#70869e", "#8a9eb4", "#a6b8ca", "#c4d2de"),
        plaza=R("#4a3434", "#624644", "#7c5a54", "#967066", "#ae887a", "#c4a292", "#dabeae"),
        ground2=R("#3e6c98", "#5486ae", "#6ea2c4", "#8cbcd6", "#aed4e6", "#d0eaf4"),
        ground1=R("#322a2c", "#463a3a", "#5c4c4a", "#74605a", "#8c766c", "#a48e82", "#bca89c"),
        cliff=R("#202c42", "#2e3c56", "#40506a", "#566880", "#6e8296", "#8a9cae", "#aab8c6", "#cdd7e0"),
        under=R("#060a16", "#0a1120", "#101a2e", "#18263e", "#223450", "#2e4464", "#40587a"),
        stone=R("#2e3c54", "#42526c", "#5a6c84", "#74879c", "#90a2b4", "#b0becc", "#d0dae2", "#f0f5f8"),
        field=R("#8aa6c4", "#a2bcd4", "#bad0e2", "#d0e2ee", "#e4f0f7", "#f8fcfe"),
        ice=R("#2a6098", "#4480b2", "#629eca", "#86badc", "#aad2ea", "#cce6f4", "#e8f6fc", "#ffffff"),
        water=R("#081a30", "#0c2842", "#143a58", "#20506e", "#346a88", "#5288a2", "#80aabe", "#c8e0ea"),
        rose=R("#3a1c34", "#542846", "#70385a", "#8c4c6e", "#a66684", "#c0869e"),
        moss=R("#7a98b8", "#94b0ca", "#b0c8dc", "#cadeea", "#e2f0f6", "#f8fcff"),
        plaster=R("#6a5848", "#8c7860", "#aa987c", "#c6b698", "#ded0b4", "#f0e6d0", "#fcf8ec")),
    "dg_royal": dict(
        ground=R("#5a3424", "#764630", "#925a3e", "#aa704e", "#c08862", "#d4a27c", "#e6be9c"),
        plaza=R("#4a3a2c", "#665240", "#826c54", "#9e886a", "#b8a484", "#d0c0a2", "#e8dcc4"),
        ground2=R("#8a6238", "#a67a48", "#be945c", "#d2ae74", "#e2c692", "#f0deb4"),
        ground1=R("#1c3c4c", "#285264", "#386a7c", "#4c8492", "#66a0a8", "#8abcc0", "#b4d8d8"),
        cliff=R("#42241c", "#5c3628", "#7a4c36", "#986646", "#b4825a", "#cc9e74", "#e0bc94", "#f2dabc"),
        under=R("#140a0c", "#1e1012", "#2c1818", "#3c2220", "#50302a", "#664038", "#80564a"),
        stone=R("#4e3426", "#6c4c36", "#8a6648", "#a8825e", "#c29e76", "#d8ba92", "#ecd6b4", "#fcf0d8"),
        field=R("#a87c44", "#c09456", "#d4ac6c", "#e4c288", "#f0d8a8", "#faeccc"),
        water=R("#0a2a34", "#103c46", "#18525a", "#26696e", "#3a8484", "#5ea09c", "#92c2ba", "#daeee4"),
        rose=R("#5a1620", "#7c2028", "#9e3032", "#bc463e", "#d46450", "#e88a6c"),
        moss=R("#7c5428", "#966a36", "#ae8248", "#c49c5e", "#d8b67a", "#e8d09c")),
    "dg_hull": dict(
        ground=R("#2a3440", "#3a4650", "#4e5a62", "#647076", "#7c888a", "#98a2a0", "#b6beb8"),
        plaza=R("#3a2420", "#54362c", "#704c3a", "#8c644a", "#a67e5e", "#be9a78", "#d6b898"),
        ground2=R("#2c3a38", "#3e4e48", "#526459", "#697c6c", "#829484", "#9eae9e"),
        ground1=R("#302824", "#443a32", "#5c4e42", "#746454", "#8c7c68", "#a69680", "#c0b29c"),
        cliff=R("#241a1a", "#382a26", "#4e3c34", "#665044", "#7e6656", "#98806c", "#b29c86", "#ccbaa4"),
        under=R("#050a10", "#08111a", "#0c1a24", "#122632", "#1a3442", "#244454", "#325a6a"),
        stone=R("#2a2222", "#403430", "#584842", "#725e54", "#8c766a", "#a69082", "#c0ac9e", "#dcccbe"),
        water=R("#06202c", "#0a3040", "#104456", "#185c6e", "#267886", "#40989e", "#70bcba", "#bce6de"),
        field=R("#5a6a5c", "#728270", "#8c9a86", "#a6b29e", "#c0cab8", "#dae0d2"),
        rose=R("#4a1a1c", "#662626", "#843632", "#a04a42", "#bc6456", "#d48674"),
        moss=R("#143c34", "#1e5244", "#2c6a56", "#408468", "#5c9e7e", "#82b89a"),
        plank=R("#281c1a", "#3e2c24", "#56402f", "#70563e", "#8a6e50", "#a68a68", "#c2a886"),
        plaster=R("#5a5c54", "#767868", "#94947e", "#b0ae96", "#cac8b0", "#e4e0cc", "#f6f4e4")),
    "dg_forge": dict(
        ground=R("#222024", "#323036", "#444248", "#58565a", "#6e6c6e", "#868484", "#a09e9c"),
        plaza=R("#2c1c1c", "#402a28", "#583c36", "#725048", "#8c685c", "#a68474", "#c0a292"),
        ground2=R("#302c2c", "#423e3c", "#565250", "#6c6864", "#84807c", "#9e9a96"),
        ground1=R("#1a2028", "#283038", "#3a424a", "#4e565e", "#666e74", "#80888c", "#9ea4a6"),
        cliff=R("#161216", "#241e22", "#342c30", "#463c40", "#5c5052", "#746668", "#908282", "#b0a2a0"),
        under=R("#060406", "#0c080a", "#140e10", "#1e1618", "#2c2022", "#3c2c2c", "#50403e"),
        stone=R("#1e1a1e", "#302a2e", "#443c40", "#5a5254", "#726a6a", "#8c8482", "#a8a09c", "#c8c0ba"),
        field=R("#3a3434", "#4c4644", "#605a56", "#767068", "#8e887e", "#a8a296"),
        rose=R("#3a1410", "#541c14", "#70281a", "#8c3824", "#a85034", "#c4704e"),
        moss=R("#4a1a0a", "#6e260c", "#963810", "#bc501a", "#dc7028", "#f4983e")),
    "dg_burrow": dict(
        ground=R("#3a2a34", "#4e3a42", "#644c50", "#7c6060", "#947872", "#ac9288", "#c4aea2"),
        plaza=R("#2a2650", "#3a3468", "#4e4682", "#665c9a", "#8076b0", "#9e96c4", "#c0bad8"),
        ground2=R("#2e2430", "#403240", "#544452", "#6a5866", "#826e7c", "#9c8a96"),
        ground1=R("#44281e", "#5c3a2a", "#764e38", "#906448", "#a87e5c", "#c09a76", "#d6b696"),
        cliff=R("#2a1c22", "#3e2a30", "#543c40", "#6c5050", "#846664", "#9c807a", "#b69c94", "#d0bab0"),
        under=R("#0a0612", "#120c1c", "#1c1428", "#281e38", "#362a48", "#46385a", "#5c4e70"),
        stone=R("#2e1e1a", "#462e24", "#604234", "#7a5846", "#94705a", "#ae8c74", "#c8aa92", "#e2ccb4"),
        leaf=R("#0c2a2c", "#123e3a", "#1a5446", "#266c54", "#3a8664", "#58a078", "#86bc94"),
        field=R("#6a6478", "#827c90", "#9a96a6", "#b4b0be", "#cecad4", "#e8e6ec"),
        rose=R("#5a1e40", "#7a2c56", "#9c406c", "#ba5a84", "#d27c9e", "#e6a4bc"),
        moss=R("#24302c", "#324036", "#445442", "#586a50", "#728464", "#929e80")),
    "dg_bell": dict(
        ground=R("#3e4a74", "#54628c", "#6c7ca4", "#8898ba", "#a6b4ce", "#c6d0e0", "#e6ecf2"),
        plaza=R("#34305e", "#484478", "#605c92", "#7c78aa", "#9a98c0", "#bcbad6", "#e0e0ec"),
        ground2=R("#4a6484", "#607c9a", "#7a96b0", "#96b0c4", "#b4cad8", "#d4e2ea"),
        ground1=R("#5c84b0", "#78a0c6", "#96bad8", "#b6d2e6", "#d4e6f2", "#f0f8fc"),
        cliff=R("#26305a", "#364472", "#4a5c8a", "#6478a2", "#8296b8", "#a4b4cc", "#c6d2e0", "#eaf0f6"),
        under=R("#080820", "#0e1030", "#161a42", "#202658", "#2e366e", "#404a86", "#58649e"),
        stone=R("#3a4474", "#52608e", "#6c7ca6", "#8a9abc", "#a8b6d0", "#c8d2e2", "#e4eaf2", "#fcfeff"),
        void=R("#06142c", "#0a1f3c", "#102c50", "#183c66", "#244e7c", "#346494", "#4c7eac", "#74a2c8"),
        accent=R("#8a5a18", "#b68228", "#dcac44", "#f4d074", "#fff0b8"),
        plank=R("#1c4c6c", "#286a88", "#388ca2", "#50b0ba", "#76d0ce", "#a8e8e0", "#defcf4"),
        field=R("#a0bcd8", "#b6cee4", "#cbdeee", "#def0f6", "#eef8fc", "#ffffff"),
        rose=R("#54347c", "#6e4a98", "#8a66b0", "#a684c6", "#c2a6da", "#dccaec"),
        moss=R("#86a8ca", "#a0bed8", "#bad2e4", "#d2e4ee", "#e8f4f8", "#fcffff")),
}


def wear(skin: str) -> dict:
    """Thay bảng màu của vùng gốc tại chỗ (mỗi tiến trình chỉ vẽ một khu nên không cần trả lại)."""
    P = THEMES[THEME_OF[skin]]
    P.update(SKINS[skin])
    if not skin.startswith("dg_"):
        for k in ("ground1", "ground2"):   # kéo sắc nền phụ về gần nền chính cho êm
            mix = P[k].astype(float) * .72 + P["ground"].astype(float) * .28
            P[k] = (np.round(mix / 8) * 8).clip(0, 248).astype(np.uint8)
    return P


__all__ = ["SKINS", "THEME_OF", "wear", "_soften"]

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--skin", required=True, choices=list(SKINS))
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    from PIL import Image, ImageDraw
    P = {k: v for k, v in wear(a.skin).items() if isinstance(v, np.ndarray)}
    im = Image.new("RGB", (360, len(P) * 14))
    d = ImageDraw.Draw(im)
    for i, (k, v) in enumerate(P.items()):
        d.text((2, i * 14), k, fill=(255, 255, 255))
        for j, c in enumerate(v):
            d.rectangle([100 + j * 30, i * 14, 129 + j * 30, i * 14 + 13], fill=tuple(int(q) for q in c))
    im.save(a.out)
