# v1.8.8 Adaptive Boot Provenance — Pre-release
- Hai phương thức xác minh normal startup: FD200 Ownership và Homebrew Service Ancestry từ topology thực tế LG BusyBox 1.22.1.
- Kiểm tra marker/lock/failsafe dev/ino/mtime, executable, PID/PPID/start/Boot ID, 90s readiness 2/2; không bypass FAILSAFE.
- [Bằng chứng và giới hạn](docs/adaptive-boot-provenance.vi.md). Chưa nghiệm thu TV; opt-in.
