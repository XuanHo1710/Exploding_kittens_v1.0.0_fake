# Hiệu ứng cơ chế địch (agent 6 → agent 8)

Mọi hiệu ứng đi qua sự kiện `mech_fx`: `{ actorUid, targetUid, labelVi, fxKey, amount }`.

## 1. Cách đọc fxKey

`fxKey = "<họ>.<chi tiết>"`. Vẽ theo **họ** là đủ. Khóa riêng chỉ để làm đẹp thêm khi có thời gian.

| Họ | Nghĩa | Gợi ý vẽ | Màu chữ |
|---|---|---|---|
| `open` | Địch lộ sơ hở. Tin tốt cho người chơi | Vòng sáng vỡ ra, chữ to | vàng `#fde047` |
| `cut` | Người chơi vừa phá được một luật của địch | Vệt chém sáng | xanh lá `#86efac` |
| `crack` | Giáp, vỏ, bộ phận nứt hoặc vỡ | Mảnh vụn bắn ra | trắng xanh `#bae6fd` |
| `guard` | Địch có thêm giáp, vỏ, lớp che | Khiên mờ quanh địch | xanh `#93c5fd` |
| `drain` | Địch hồi máu hoặc hút máu | Hạt bay về địch | xanh lục `#4ade80` |
| `steal` | Anh Hùng mất AP, mất bùa lợi | Hạt rời khỏi Anh Hùng | tím `#c4b5fd` |
| `mark` | Anh Hùng bị ngắm, bị nối, bị tuyên án | Dấu trên đầu Anh Hùng | hồng `#f472b6` |
| `hurt` | Luật riêng gây sát thương (nọc, siết, cháy…) | Nháy đỏ một lần | đỏ `#f87171` |
| `warn` | Sắp có chuyện lớn. Người chơi nên phản ứng ngay | Vòng cảnh báo đập chậm (≤ 2 lần/giây) | cam `#fb923c` |
| `shift` | Đổi thế, đổi hệ, lật đồng hồ, đổi mực nước | Đổi màu hào quang | tím hồng `#f0abfc` |
| `hide` | Địch lặn, ẩn mình (không chọn được) | Mờ dần còn 25% | xám `#94a3b8` |
| `show` | Địch hiện ra lại | Hiện lại, bụi tung | trắng `#f8fafc` |
| `call` | Gọi thêm quái | Vòng gọi dưới chân quái mới | lục `#a3e635` |
| `fury` | Cuồng nộ (chống đánh kéo dài) | Hào quang đỏ giữ tới hết trận | đỏ `#ef4444` |
| `flee` | Quái bỏ chạy, biến mất | Trượt ra ngoài rồi mờ | xám `#cbd5e1` |
| `boom` | Nổ | Vòng nổ | cam `#f97316` |
| `note` | Chỉ cần chữ nổi | Không vẽ gì | trắng `#e2e8f0` |

## 2. Việc client cần biết khi vẽ

1. **Quái gọi thêm trong trận Trùm** (`isSummon: true`) không phải Trùm. Đừng dùng cỡ và sheet của Trùm cho chúng. Cách chọn sheet đúng: nhìn `spriteRef`. Bắt đầu bằng `units/bosses/` thì ô 256×256, 6 hàng. Còn lại ô 192×192, 4 hàng.
2. **Phân thân của Nocturne Weaver** (`weaver_shade`) dùng chính sheet của Trùm, nên vẽ nhỏ hơn Trùm khoảng 25% và trong hơn một chút.
3. `untargetable: true` (lặn, ẩn): vẽ mờ, không cho chọn. Engine tự đổi sang mục tiêu khác.
4. Quái biến mất không qua đòn đánh (`flee.*`, `drain.sylvan_bloom`, …): `alive` thành `false` mà không có sự kiện `death`. Hãy cho nó mờ dần.
5. Số liệu cho sân đấu nằm ở `session.arena` (xem mục 4).
6. Thanh cơ chế: gọi `mechanicOf(u)?.hud?.(session, u)`. Hàm thuần, gọi bao nhiêu lần cũng được. `danger` nghĩa là cần cảnh báo, `ready` nghĩa là người chơi đang có lợi.

## 3. Danh sách fxKey

"Mục tiêu" là `targetUid`: chữ nổi và hình vẽ đặt lên đơn vị này. `expedition-boss-mechanics.test.cjs` kiểm mọi khóa trong mã đều có ở đây.

### Chung cho mọi địch có cuồng nộ

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `warn.fury` | Cuồng nộ sắp tới | hai lượt trước cuồng nộ | địch đó |
| `fury.start` | Cuồng nộ bắt đầu | lượt đầu cuồng nộ | địch đó |

### Sylvan Warden

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `call.sylvan_sprout` | Mọc một Mầm Rễ | gieo mầm, sang pha 2 | mầm mới |
| `warn.sylvan_sprout` | Mầm sắp nở | mầm sống được một lượt | mầm |
| `drain.sylvan_bloom` | Mầm nở, Trùm hồi máu | mầm sống đủ hai lượt | Trùm (người phát là mầm, mầm biến mất) |
| `cut.sylvan_root` | Mầm bị diệt, Trùm mất thế | mỗi mầm chết | Trùm |
| `warn.sylvan_gather` | Bão Gai sẽ tới ở lượt sau | đòn Gom Gió | Trùm |
| `drain.sylvan_absorb` | Mầm bị hút vào Bão Gai | lúc Bão Gai nổi | Trùm (người phát là mầm, mầm biến mất) |
| `open.sylvan_dry` | Kiệt nhựa, chịu đau hơn | Bão Gai mà không còn mầm | Trùm |
| `cut.sylvan_thorn` | Đỡ trọn Bão Gai | nhịp cuối | Trùm |
| `shift.sylvan_wrath` | Sang pha 2 | đổi pha | Trùm |

### Boreal Chevalier

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `crack.boreal_plate` | Vỡ một mảnh giáp | đủ ba vết nứt | Trùm |
| `open.boreal_bare` | Hết giáp | vỡ mảnh cuối hoặc Choáng | Trùm |
| `warn.boreal_refreeze` | Sắp đúc lại giáp | đòn Gọi Giá Rét | Trùm |
| `cut.boreal_refreeze` | Lửa chặn đúc giáp | chiêu Hỏa | Trùm |
| `guard.boreal_plate` | Đúc lại giáp | lượt sau Gọi Giá Rét, hoặc lên ngựa lại | Trùm |
| `shift.boreal_dismount` | Xuống ngựa | sang pha 2, hoặc mất ngựa | Trùm |
| `call.boreal_steed` | Ngựa Băng ra sân | lúc xuống ngựa | ngựa |
| `shift.boreal_mount` | Lên ngựa lại | ngựa sống đủ ba lượt | Trùm (người phát là ngựa, ngựa biến mất) |
| `mark.boreal_duel` | Bị thách đấu | cuối lượt Trùm | Anh Hùng |
| `open.boreal_duel` | Thắng keo đấu | người bị thách đỡ trọn | Trùm |
| `open.boreal_steed` | Ngựa gục, Trùm ngã | hạ Ngựa Băng | Trùm |

### Chronos Khepri

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `warn.khepri_sand` | Cát còn một nấc | cuối lượt Trùm | Trùm |
| `cut.khepri_jam` | Cát đã kẹt | đỡ, né, chiêu Băng đủ số | Trùm |
| `open.khepri_stuck` | Đồng hồ gãy nhịp, Trùm chậm lại | hết cát khi đã kẹt | Trùm |
| `shift.khepri_flip` | Đồng hồ lật: hồi máu, đảo lượt | hết cát khi chưa kẹt | Trùm |
| `hurt.khepri_echo` | Vết thương dội lại | lật ở pha 2 | Anh Hùng |
| `shift.khepri_phase` | Sang pha 2 | đổi pha | Trùm |

### Leviathan Sovereign

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `shift.leviathan_rise` | Nước dâng một nấc | đầu lượt Trùm | Trùm |
| `cut.leviathan_ebb` | Nước rút | chiêu Mộc, đỡ sóng, phản W, Choáng | Trùm |
| `steal.leviathan_flood` | Ngập nước, mất 1 AP | nước đầy | từng Anh Hùng |
| `shift.leviathan_phase` | Sang pha 2 hoặc 3 | đổi pha | Trùm |
| `hide.leviathan_dive` | Trùm lặn | đòn Lặn | Trùm |
| `call.leviathan_arm` | Xúc Tu nổi lên | lúc lặn | Xúc Tu |
| `show.leviathan_breach` | Trùm trồi lên đánh | hết giờ lặn | Trùm |
| `open.leviathan_beached` | Mắc cạn, chịu đau hơn | diệt hết Xúc Tu | Trùm |
| `cut.leviathan_bite` | Táp hụt | không ai trúng đòn nuốt | Trùm |
| `mark.leviathan_swallow` | Bị nuốt | trúng đòn nuốt | Anh Hùng |
| `hurt.leviathan_acid` | Dịch bụng | đầu lượt Trùm | người trong bụng |
| `open.leviathan_spit` | Bị ép khạc ra | người trong bụng đánh đủ, hoặc Choáng | Trùm |
| `note.leviathan_release` | Được nhả ra | hết ba lượt | Anh Hùng |

### Vulcan Titan

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `note.vulcan_expose` | Lộ một bộ phận | cuối lượt Trùm, hoặc đỡ trọn | Trùm |
| `crack.vulcan_part` | Bộ phận nứt | mỗi chiêu trúng | Trùm |
| `open.vulcan_part` | Vỡ một bộ phận | bộ phận hết độ bền | Trùm |
| `warn.vulcan_raise` | Nâng búa, lượt sau đập | pha 3 | Trùm |
| `boom.vulcan_overheat` | Nổ lò | nhiệt đầy 100 | Trùm |
| `open.vulcan_cool` | Lò nguội, chịu đau hơn | sau khi nổ lò | Trùm |
| `hurt.vulcan_radiate` | Hơi nóng | đầu lượt Trùm ở pha 3 | từng Anh Hùng |
| `shift.vulcan_phase` | Sang pha 2 hoặc 3 | đổi pha | Trùm |

### Nocturne Weaver

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `mark.nocturne_thread` | Bị nối tơ | đòn Dệt Tơ | hai Anh Hùng |
| `hurt.nocturne_share` | Đau lây qua tơ | bạn cùng tơ trúng đòn | Anh Hùng kia |
| `cut.nocturne_thread` | Đứt tơ | né trọn, chiêu Quang, Choáng | Trùm |
| `call.nocturne_shade` | Bóng giả hiện ra | sang pha 2, đòn Tách Bóng | bóng |
| `cut.nocturne_reveal` | Lộ bóng cầm tơ | đỡ hoặc né nhịp cuối | bóng cầm tơ |
| `open.nocturne_bare` | Trùm lộ mặt | hạ đúng bóng | Trùm |
| `warn.nocturne_wrong` | Nhầm bóng, cả đội yếu đi | hạ sai bóng | Trùm |
| `mark.nocturne_blood` | Bị buộc tơ máu | pha 3 | Anh Hùng |
| `drain.nocturne_blood` | Hút máu qua tơ | người bị buộc trúng đòn | Trùm |
| `open.nocturne_blood` | Giật ngược tơ | người bị buộc đỡ trọn | Trùm |
| `shift.nocturne_phase` | Sang pha 2 hoặc 3 | đổi pha | Trùm |

### Seraphina

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `steal.seraphina_voice` | Gom một tiếng nói | Anh Hùng trúng đòn | Seraphina |
| `steal.seraphina_keep` | Giữ tiếng nói người ngã | có người vừa ngã | Seraphina |
| `steal.seraphina_resist` | Đánh sai hệ, nàng được thêm tiếng nói | pha 2 | Seraphina |
| `cut.seraphina_voice` | Một tiếng nói ra đi | chiêu Quang, đúng hệ, phản W, Choáng | Seraphina |
| `shift.seraphina_borrow` | Mượn giọng người giữ lửa cũ | đủ tiếng nói ở pha 1 | Seraphina |
| `call.seraphina_echo` | Tiếng Vọng hiện ra | mượn Giọng Rừng | Tiếng Vọng |
| `drain.seraphina_echo` | Lời ru hồi máu | lượt Tiếng Vọng | Seraphina |
| `cut.seraphina_echo` | Tiếng Vọng tan | hạ Tiếng Vọng | Seraphina |
| `crack.seraphina_plate` | Vỡ mảnh băng | đỡ hai nhịp khi có Giọng Băng | Seraphina |
| `drain.seraphina_rewind` | Thời gian quay lại, nàng hồi máu | Giọng Cát không bị chặn | Seraphina |
| `cut.seraphina_rewind` | Chặn được Giọng Cát | đỡ đủ ba nhịp hoặc Choáng | Seraphina |
| `shift.seraphina_aurora` | Sang pha 2 | đổi pha | Seraphina |
| `shift.seraphina_color` | Cực quang đổi hệ | cuối lượt ở pha 2 | Seraphina |
| `shift.seraphina_farewell` | Sang pha 3 | đổi pha | Seraphina |
| `warn.seraphina_breath` | Lấy hơi, lượt sau là Khúc Tiễn Đưa | pha 3 | Seraphina |
| `cut.seraphina_breath` | Đứt hơi | Choáng lúc lấy hơi | Seraphina |
| `note.seraphina_symphony` | Bắt đầu Khúc Tiễn Đưa | lúc ra đòn | Seraphina |
| `open.seraphina_release` | Mọi tiếng nói được ra đi. Khoảnh khắc lớn nhất trận | đỡ trọn năm nhịp | Seraphina |
| `open.seraphina_return` | Người ngã trở về | cùng lúc trên | Anh Hùng sống lại |

### Gác Cổng

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `warn.stag_run` | Meadow Stag đủ đà | đủ bậc chạy đà | địch đó |
| `open.stag_trip` | Vấp ngã | đỡ được cú húc | địch đó |
| `guard.moss_coat` | Mọc thêm rêu | đầu lượt, khi còn lính | địch đó |
| `crack.moss_burn` | Cháy rêu | chiêu Hỏa | địch đó |
| `mark.wolf_prey` | Bị đánh hơi | cuối lượt | Anh Hùng |
| `open.wolf_lost` | Mất dấu | con mồi né trọn một đòn | địch đó |
| `warn.golem_core` | Lõi sắp nổ | đủ lạnh | địch đó |
| `boom.golem_burst` | Nổ giá rét | lúc nổ | địch đó |
| `crack.golem_melt` | Tan lạnh | chiêu Hỏa | địch đó |
| `hide.prowler_snow` | Ẩn vào tuyết | cuối lượt | địch đó |
| `show.prowler_ambush` | Lao ra | đòn phục kích | địch đó |
| `show.prowler_bare` | Hết chỗ ẩn | không còn đồng bọn | địch đó |
| `open.prowler_bare` | Lộ hẳn | đỡ được phục kích | địch đó |
| `warn.lancer_ready` | Đủ ba ngọn thương | gom đủ | địch đó |
| `boom.lancer_volley` | Phóng loạt | lúc phóng | địch đó |
| `crack.lancer_spear` | Gãy một ngọn | chiêu có hai nhịp hoàn hảo | địch đó |
| `mark.scorpio_venom` | Dính nọc | trúng đòn | Anh Hùng |
| `hurt.scorpio_venom` | Nọc phát | đủ giờ | Anh Hùng |
| `cut.scorpio_venom` | Giải nọc | đỡ một nhịp | Anh Hùng |
| `cut.scorpio_resist` | Kháng nọc | nọc phát lúc đang có Tái Sinh | Anh Hùng |
| `shift.ushabti_disc` | Đổi Ngày và Đêm | cuối lượt | địch đó |
| `cut.ushabti_disc` | Dập đĩa về Ngày | chiêu Băng | địch đó |
| `guard.mirage_image` | Tạo ảo ảnh | ba lượt một lần | địch đó |
| `crack.mirage_image` | Tan ảo ảnh | chiêu đánh trúng nó | địch đó |
| `cut.mirage_parry` | Đỡ làm tan ảo ảnh | đỡ trọn một đòn | địch đó |
| `mark.serpent_coil` | Bị quấn | trúng đòn | Anh Hùng |
| `hurt.serpent_coil` | Siết | đầu lượt địch | Anh Hùng |
| `cut.serpent_coil` | Thoát | nhịp hoàn hảo, chiêu Mộc, Choáng | địch đó |
| `guard.coral_shut` | Đóng vỏ | trúng ba nhịp | địch đó |
| `shift.coral_open` | Mở vỏ | đầu lượt | địch đó |
| `crack.coral_pry` | Cạy vỏ | chiêu Mộc | địch đó |
| `steal.kraken_ap` | Mất 1 AP | trúng đòn | Anh Hùng |
| `cut.kraken_ap` | Giật lại AP | đỡ trọn một đòn | Anh Hùng |
| `open.kraken_drop` | Nhả hết AP | Choáng | địch đó |
| `warn.automaton_seal` | Khóa van, sắp nổ | đòn Khóa Van | địch đó |
| `boom.automaton_blast` | Nổ hơi | lượt sau khóa van | địch đó |
| `open.automaton_valve` | Bật van | đánh đủ 8% máu, hoặc hai chiêu Thủy | địch đó |
| `shift.drake_rise` | Cất cánh | đổi thế | địch đó |
| `open.drake_crash` | Rơi | đỡ cú bổ nhào | địch đó |
| `mark.executioner_doom` | Bị tuyên án | đòn Tuyên Án | Anh Hùng |
| `open.executioner_stumble` | Án không thành | người bị tuyên án được hồi trên 70% máu | địch đó |
| `open.stalker_miss` | Đoán sai | người chơi đổi kiểu thủ | địch đó |
| `shift.kitsune_tail` | Rụng đuôi, đổi hệ | mất máu tới mốc | địch đó |
| `warn.judge_tilt` | Cân lệch hẳn | cân lệch tối đa | địch đó |
| `boom.judge_verdict` | Phán quyết | lúc ra đòn | địch đó |
| `shift.archon_vow` | Ra lời nguyện mới | cuối lượt | địch đó |
| `guard.archon_sin` | Phạm lời nguyện, nó được che | Anh Hùng phạm | địch đó |
| `open.archon_kept` | Giữ lời nguyện, nó lộ sơ hở | đầu lượt, không ai phạm | địch đó |
| `shift.archon_hue` | Đổi điểm yếu | cuối lượt | địch đó |
| `crack.archon_hue` | Phổ rạn | đánh đúng hệ | địch đó |
| `open.archon_hue` | Bẻ phổ | đánh đúng hệ đủ lần | địch đó |

### Quái thường và thú

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `call.slime_split` | Tách đôi | mất nửa máu | quái mới |
| `steal.goblin_ap` | Móc túi 1 AP | trúng đòn | Anh Hùng |
| `cut.goblin_ap` | Lấy lại AP | hạ hoặc Phá Thế nó | Anh Hùng |
| `warn.boar_paw` | Cào đất, sắp húc | lượt gồng | địch đó |
| `open.boar_dizzy` | Choáng váng | đỡ cú húc | địch đó |
| `note.fox_nimble` | Nhịp đầu chỉ sượt | trúng nhịp đầu | địch đó |
| `flee.rabbit` | Chạy mất | yếu máu | địch đó (biến mất) |
| `call.chicken_kin` | Gọi bầy | lượt thứ hai | quái mới |
| `call.kin_swarm` | Đòn gọi bầy gọi thêm một con thật (yếu, tối đa 2 con trên sân) | sau nhịp cuối, nếu đòn trúng ít nhất một nhịp | quái mới |
| `guard.sheep_moss` | Choàng rêu | cuối lượt | đồng bọn |
| `hide.bandit_feign` | Giả chết | yếu máu | địch đó |
| `show.bandit_rise` | Bật dậy | lượt sau | địch đó |
| `boom.wisp_shatter` | Vỡ lạnh | chết | người hạ nó |
| `warn.yeti_rage` | Nổi khùng | trúng bốn chiêu | địch đó |
| `open.owl_low` | Sà xuống | đỡ | địch đó |
| `open.goat_slip` | Trượt chân | đỡ | địch đó |
| `hide.wyrm_dig` | Chui cát | lượt chui | địch đó |
| `show.wyrm_gulp` | Trồi lên | lượt sau | địch đó |
| `mark.mummy_wrap` | Bị trói chân | trúng ba lần | Anh Hùng |
| `drain.camel_water` | Nhả nước cứu đồng bọn | có con dưới nửa máu | đồng bọn |
| `mark.spider_web` | Dính tơ | dùng đòn thường đánh nó | Anh Hùng |
| `hurt.jelly_shock` | Giật điện | từ nhịp thứ ba của chiêu | Anh Hùng |
| `steal.corsair_buff` | Mất một bùa lợi | trúng đòn | Anh Hùng |
| `guard.turtle_shell` | Che cho đồng bọn | cuối lượt | địch đó |
| `boom.imp_burst` | Nổ | chết | người hạ nó |
| `cut.imp_doused` | Bị dập, không nổ | hạ bằng chiêu Thủy | địch đó |
| `drain.salamander_fire` | Tắm lửa | trúng chiêu Hỏa | địch đó |
| `cut.salamander_wet` | Co lại | trúng chiêu Thủy | địch đó |
| `drain.acolyte_rite` | Hiến tế | đồng bọn chết | địch đó |
| `open.cow_bonk` | Đập đầu | đỡ trọn cú húc | địch đó |
| `drain.bat_blood` | Hút máu | trúng đòn | địch đó |
| `shift.wraith_faint` | Mờ đi | cuối lượt | địch đó |
| `shift.wraith_solid` | Hiện ra | cuối lượt | địch đó |
| `shift.moth_color` | Đổi hệ | cuối lượt | địch đó |
| `shift.horse_fast` | Nhanh hơn | trúng mà không ai đỡ | địch đó |
| `open.sentinel_mirror` | Gương nứt | đỡ trọn đòn bắt chước | địch đó |

## 3b. Đợt 012: Trùm thêm pha, chiêu cuối, Quán Quân, bầy

| fxKey | Nghĩa | Khi nào | Hiện trên |
|---|---|---|---|
| `crack.sylvan_knot` | Nứt một mắt gỗ | pha 3, chiêu trúng hoặc thắng đòn | Trùm |
| `open.sylvan_knot` | Mắt gỗ vỡ hết | pha 3 | Trùm |
| `warn.sylvan_worldroot` | Gồng Rễ Trăm Năm | pha 3 | Trùm |
| `boom.sylvan_worldroot` | Rễ Trăm Năm | chiêu cuối | Trùm |
| `cut.sylvan_worldroot` | Đứt mạch rễ | Phá Thế lúc gồng | Trùm |
| `shift.sylvan_elder` | Hóa cây cổ thụ | vào pha 3 | Trùm |
| `cut.boreal_torch` | Nhóm lại đuốc | chiêu Hỏa hoặc thắng đòn, pha 3 | Trùm |
| `steal.boreal_torch` | Gió tạt đuốc | trúng hai nhịp, pha 3 | Trùm |
| `warn.boreal_polar` | Gồng Thương Cực Bắc | pha 3 | Trùm |
| `boom.boreal_polar` | Thương Cực Bắc | chiêu cuối | Trùm |
| `cut.boreal_polar` | Cực Bắc tắt | Phá Thế lúc gồng | Trùm |
| `shift.boreal_night` | Đêm không lửa | vào pha 3 | Trùm |
| `mark.khepri_hand` | Kim giờ chỉ vào | cuối lượt Trùm, pha 3 | Anh Hùng |
| `steal.khepri_hand` | Trễ giờ, mất AP | đầu lượt Trùm, pha 3 | Anh Hùng |
| `cut.khepri_hand` | Kịp giờ | người bị chỉ ra chiêu | Trùm |
| `warn.khepri_zero` | Gồng Giờ Không | pha 3 | Trùm |
| `boom.khepri_zero` | Giờ Không | chiêu cuối | Trùm |
| `open.khepri_hand` | Kim gãy | kẹt đủ cát lúc gồng | Trùm |
| `shift.khepri_still` | Giờ đứng | vào pha 3 | Trùm |
| `warn.leviathan_deluge` | Gồng Đại Hồng Thủy | pha 3 | Trùm |
| `boom.leviathan_deluge` | Đại Hồng Thủy | chiêu cuối | Trùm |
| `cut.leviathan_deluge` | Nước rút sạch | Phá Thế lúc gồng | Trùm |
| `warn.vulcan_forge` | Gồng Rèn Mặt Trời | pha 3 | Trùm |
| `boom.vulcan_sun` | Rèn Mặt Trời | chiêu cuối | Trùm |
| `cut.vulcan_forge` | Búa hụt lửa | vỡ bộ phận hoặc Phá Thế lúc gồng | Trùm |
| `warn.nocturne_dark` | Tắt trăng | pha 3 | Trùm |
| `boom.nocturne_night` | Đêm Cuối | chiêu cuối | Trùm |
| `cut.nocturne_moon` | Trăng sáng lại | chiêu Quang, đúng hệ khắc, giật tơ | Trùm |
| `cut.seraphina_lamp` | Thắp một đài lửa | pha 4 | Trùm |
| `warn.seraphina_dawn` | Gồng Ánh Đầu Ngày | pha 4 | Trùm |
| `boom.seraphina_dawn` | Ánh Đầu Ngày | chiêu cuối | Trùm |
| `open.seraphina_dawn` | Nàng buông tay | đủ đài lửa | Trùm |
| `cut.seraphina_dawn` | Ánh sáng tắt | Phá Thế lúc gồng | Trùm |
| `shift.seraphina_alone` | Nàng một mình | vào pha 4 | Trùm |
| `warn.straw_rattle` | Gõ ba tiếng mõ | Quán Quân 1 | Quán Quân |
| `cut.straw_task` | Đúng một tiếng mõ | Quán Quân 1 | Quán Quân |
| `open.straw_burst` | Bung rơm | đủ ba việc | Quán Quân |
| `boom.straw_harvest` | Mùa Gặt | hết hạn | Quán Quân |
| `warn.post_ledger` | Mở sổ | Quán Quân 2 | Quán Quân |
| `open.post_ledger` | Sổ khớp | máu cả đội đều nhau | Quán Quân |
| `boom.post_night` | Đêm Dài | Quán Quân 2 | Quán Quân |
| `warn.cook_pot` | Bưng nồi | Quán Quân 3 | Quán Quân |
| `cut.cook_pot` | Hớt bọt | chiêu nhiều nhịp hoặc chiêu Băng | Quán Quân |
| `open.cook_pot` | Cơm khét | hớt sạch nồi | Quán Quân |
| `boom.cook_pot` | Trào nồi | Quán Quân 3 | Quán Quân |
| `shift.anchor_chain` | Kéo xích cho bằng máu | Quán Quân 4 | đầu kia |
| `open.anchor_snap` | Xích giật ngược | hạ một đầu khi đầu kia yếu | đầu còn lại |
| `fury.anchor_captain` | Ông nổi giận | neo gục sớm | Quán Quân |
| `mark.hollow_ember` | Cầm than, chuyền than | Quán Quân 5 | Anh Hùng |
| `cut.hollow_ember` | Than tắt | chiêu Thủy của người cầm | Quán Quân |
| `open.hollow_ember` | Ném trả than | người cầm thắng sạch một đòn | Quán Quân |
| `boom.hollow_ember` | Than nổ | hết giờ | Anh Hùng |
| `guard.patch_sew` | Vá dày một hệ | Quán Quân 6 | Quán Quân |
| `crack.patch_tear` | Rách toạc | đánh hệ chưa vá | Quán Quân |
| `open.patch_burst` | Bung hết miếng vá | Phá Thế | Quán Quân |
| `cut.lantern_wick` | Tắt một tim đèn | Quán Quân 7 | Quán Quân |
| `warn.lantern_trim` | Thắp lại một tim | Quán Quân 7 | Quán Quân |
| `open.lantern_cold` | Đèn nguội | tắt đủ bảy tim | Quán Quân |
| `boom.lantern_seven` | Bảy Ngọn | Quán Quân 7 | Quán Quân |
| `call.pack` | Chiêu chung của bầy: cùng lao vào | quái thường | con cùng đánh |
| `assault_good` / `assault_great` | Thưởng Loạn Đả khá / đẹp | điểm từ 50 / từ 80 | Anh Hùng |

### Đợt 014: loài mới, biến thể, tính chất quái

Luật ở `boss-mechanics-wild.ts`. Tính chất nằm ở `CombatantRuntime.traits`, trạng thái ở `mech` (xem `TRAIT_MECH_KEYS` trong `monster-traits.ts`).

| fxKey | Nghĩa | Lúc phát | Mục tiêu |
|---|---|---|---|
| `guard.beetle_curl` | Bọ gai cuộn tròn, chịu ít đòn | lượt cuộn | địch đó |
| `open.beetle_flip` | Lật ngửa | đỡ cú lăn | địch đó |
| `mark.pollen_sleep` | Buồn ngủ (Trì Hoãn) | đòn trúng đầu tiên mỗi lượt | Anh Hùng |
| `hide.lynx_snow` | Mèo tuyết nấp, không nhắm được | lượt nấp | địch đó |
| `show.lynx_pounce` | Lao ra vồ | lượt sau | địch đó |
| `open.lynx_tumble` | Ngã nhào | đỡ cú vồ | địch đó |
| `warn.golem_raise` | Giơ búa băng, sắp đập | lượt gồng | địch đó |
| `open.golem_crack` | Búa nứt | đỡ nhát đập | địch đó |
| `cut.golem_drop` | Rơi búa | Phá Thế lúc giơ búa | địch đó |
| `mark.scorpion_grab` | Bị kẹp, lượt sau bị chích | trúng đòn | Anh Hùng |
| `open.scorpion_tail` | Cụp đuôi | đỡ cú chích | địch đó |
| `shift.djinn_mirage` | Dựng ảo ảnh | ba lượt một lần | địch đó |
| `cut.djinn_mirage` | Ảo ảnh tan | trúng chiêu đơn | địch đó |
| `warn.eel_charge` | Tích điện, sắp phóng cả đội | lượt gồng | địch đó |
| `cut.eel_discharge` | Xả mất điện | Phá Thế lúc tích điện | địch đó |
| `warn.puffer_swell` | Phồng gai, sắp nổ cả đội | mất nửa máu | địch đó |
| `hurt.slug_trail` | Vệt lửa (Thiêu Đốt) | đòn trúng đầu tiên mỗi lượt | Anh Hùng |
| `shift.harpy_rise` | Bay cao: đánh gần chỉ nửa sức | lượt bay | địch đó |
| `open.harpy_fall` | Rơi xuống | đỡ cú bổ nhào | địch đó |
| `shift.stalker_shade` | Nấp bóng: đòn sau +30% | cuối lượt | địch đó |
| `cut.stalker_shade` | Lộ ra | bị đánh trúng | địch đó |
| `warn.hound_howl` | Tru lên (Cường Lực) | đồng bọn ngã | địch đó |
| `warn.ray_full` | Đủ ba tia sáng, sắp quét cả đội | cuối lượt | địch đó |
| `cut.ray_dim` | Mất một tia sáng | trúng hệ khắc | địch đó |
| `crack.mantis_blade` | Lưỡi hái mẻ | đỡ đủ hai nhịp | địch đó |
| `crack.trait_armor` | Bọc Giáp: vỡ giáp | bị Phá Thế | địch đó |
| `fury.trait_rage` | Cuồng Nộ: đỏ lên, đánh mạnh hơn | dưới 40% máu | địch đó |
| `call.trait_split` | Phân Thân: tách ra con nhỏ | bị hạ | con mới |
| `warn.trait_fuse` | Dễ Nổ: xác sắp nổ, tới lượt ngay | bị hạ | xác sắp nổ |
| `boom.trait_blast` | Xác nổ (cuối lượt thì tan đi) | lúc xác ra đòn | xác sắp nổ |
| `drain.trait_regen` | Tự Hồi | đầu lượt | địch đó |
| `cut.trait_regen` | Hết tự hồi | trúng hệ khắc | địch đó |
| `hurt.trait_thorns` | Gai Phản dội lại | sau chiêu đánh gần | Anh Hùng |
| `cut.trait_leader` | Đầu Đàn ngã: cả bọn hết mạnh thêm | bị hạ | địch đó |
| `drain.trait_lifesteal` | Hút Máu | đòn trúng | địch đó |

## 4. `session.arena`

| Khóa | Trùm | Giá trị |
|---|---|---|
| `water` | Leviathan Sovereign | 0..5, mực nước |
| `heat` | Vulcan Titan | 0..100, nhiệt lò |
| `sand` / `sandMax` / `sandDir` | Chronos Khepri | cát còn lại / tối đa / 0 xuôi, 1 ngược |
| `voices` | Seraphina | 0..7, số tiếng nói đang giữ |
| `sprouts` | Sylvan Warden | số mầm còn sống |
| `blizzard` | Boreal Chevalier | 0 cưỡi ngựa, 1 xuống ngựa |
| `moon` | Nocturne Weaver | 1, 2, 3 theo pha |
| `elder` | Sylvan Warden | 1 khi vào pha 3 |
| `torch` | Boreal Chevalier | 0..3, đuốc của đội ở pha 3 |
| `lamps` | Seraphina | số đài lửa đã thắp ở pha 4 |
| `bubbles` | Sunpot Cook | 0..6, bọt nồi |
| `ember` | Hollow Captain | 1 khi có người cầm than |
| `wicks` | Undying Lantern | 0..7, tim còn cháy |
