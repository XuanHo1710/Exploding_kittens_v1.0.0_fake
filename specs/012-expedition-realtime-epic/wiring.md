# Việc nối của điều phối

| # | Từ | Việc | Trạng thái |
|---|---|---|---|
| 1 | agent 10 | Mức "Tự chỉnh": service, gateway, rpc, result-ui, ExpeditionBoard | Xong |
| 2 | agent 7 | ExpeditionBoard chấp nhận hành động `assault` khi phát hình (tạm coi như player_skill) | Xong, chưa xem trong game |
| 3 | agent 10 | Cửa sổ đỡ/né chỉ nhân một nơi: sân mới truyền `window`, bỏ nhân ở ExpeditionBoard trên đường đó | Xong, chưa xem trong game |
| 4 | agent 10 | Vào khu: ghi currentZoneId + visitedZones rồi `questSignal(profile, { kind: 'zone', zoneId, mapId }, now)` | Xong, chưa xem trong game |
| 5 | agent 10 | Giải câu đố lần đầu: `{ kind: 'puzzle', puzzleId, zoneId }` | Xong, chưa xem trong game |
| 6 | agent 10 | Thắng Quán Quân, đã ghi clearedChampions: `{ kind: 'champion', championId, zoneId }` | Xong, chưa xem trong game |
| 7 | agent 10 | ExpeditionBoard: trước trận Quán Quân phát `storySceneFor({ kind: 'pre_champion', championId })` như pre_boss | Xong, chưa xem trong game |
| 8 | agent 10 | useEffect phát cảnh chạy lại khi `currentZoneId` hoặc `clearedChampions` đổi | Xong, chưa xem trong game |
| 9 | agent 10 | Trạm nghỉ trong khu gửi `{ kind: 'rest', anchorId }`; rương khu ghi `<zoneId>_chest_N` rồi gửi `{ kind: 'chest', chestId }` | Xong, chưa xem trong game |
| 10 | agent 1 | Chuyển cảnh pixelfx trong ExpeditionBoard (kind 'dungeon' khi vào hầm) | Xong, chưa xem trong game |
| 11 | agent 1 | 18 hiệu ứng thế giới chưa ai gọi (campfire, torch-ignite, quest-complete, rest-heal, secret-found, portal-burst…) | Giao agent 9, kiểm ở cuối |
| 12 | agent 7 | Test assets-and-e2e đọc bản đồ theo zoneId | Xong |
| 13 | agent 7 | Loạn Đả: sau `break_stagger`, nếu `assaultTargets(session)` có địch thì mở màn, rồi `executeTurnAction(session, { stepIndex, actorUid, kind: 'assault', targetUid, score }, rng)`; phát riêng sự kiện `'assault'` | Xong, chưa xem trong game |
| 14 | agent 7 | Tự đánh: truyền `assaultScore` vào `autoBattleAction` (`AUTO_ASSAULT_SCORE`: moi 35, quen 65, gioi 90) | Không cần: giao diện không có nút tự đánh |
| 15 | agent 7 | Vào trận Quán Quân: `createBattleSession({ encounterKind: 'wild', targetId: champion.packId, mapId })` | Xong, chưa xem trong game |
| 16 | agent 7 | Thắng Quán Quân: gọi `onChampionWon(profile, targetId)` ở service | Xong, chưa xem trong game |
| 17 | agent 7 | Nhuộm hình Quán Quân bằng `tintHex`, hiện `ruleVi` trước trận | Xong, chưa xem trong game |
| 18 | agent 7 | Sylvan 97% (trần 95%), Nocturne khoảng 97%: giao agent 10 | Chờ agent 10 |
| 19 | agent 7 | Hiệu ứng nổ của mẫu né dùng bộ chung theo vùng, chưa dùng hiệu ứng riêng của agent 3 | Xong (agent 3, 6), chưa xem trong game |
| 20 | agent 9 | Vá khu con, câu đố, đi nhanh, bản đồ lớn: 6 file; bản cũ ở `server/tmp/backup-before-agent9-patch/` | Xong, chưa xem trong game |
| 21 | agent 9 | Test không ghi vào Redis thật nữa (`EXPEDITION_FORCE_MEMORY_REDIS=1` trong check.sh) | Xong |
| 22 | điều phối, agent 7 | Ngựa Boreal sống 2 lượt; Vó Bão Tuyết mở đầu pha 2 khi ngựa còn sống, lực 0,75 | Xong, đã đo |
| 23 | agent 8 | Cửa (116,49) ở 07-aurora-zenith-wilds dẫn vào chỗ cụt | Xong |
| 24 | agent 9 | Máy chủ chặn đọc sớm bia khoá (`requireLore` trong expedition-quests) | Xong, đang chạy test |
| 25 | agent 10 | Rèn Bùa (máy chủ, rpc, nút ở trang Bùa) | Xong, chưa xem trong game |
| 26 | agent 10 | Báo EXP giảm ở màn kết quả; nhắc quay quà ×10 trước Trùm đầu | Xong, chưa xem trong game |
| 27 | agent 10 | Thông báo EXP của câu đố và Quán Quân | Xong, chưa xem trong game |
