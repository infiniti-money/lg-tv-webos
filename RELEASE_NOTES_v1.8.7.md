# v1.8.7 Homebrew Boot Synchronization — Pre-release
- Capture ancestry/FD200/Boot ID, worker detached, chờ normal startup tối đa 90s, readiness 2/2.
- Bảo toàn Guardian, journal, watchdog, Resident Launcher; không sửa Homebrew/firmware hay xóa FAILSAFE.
- v1.8.6: 9/9 render, 0 fallback, SIGTERM rollback PASS; Permanent Boot FAIL. [Bằng chứng](docs/homebrew-boot-sync.vi.md).
- Chưa nghiệm thu TV; SSH chưa xác định nguyên nhân. Opt-in.
