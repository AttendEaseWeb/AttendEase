# Manual checks (phone) — not required for automated "done"

No browser in CI. Verify on device.

1. **Airplane-mode attendance:** enable `VITE_LOCAL_FIRST=true`, open Take Attendance, toggle airplane mode, mark attendance for a class offline, confirm `Saved on device`, restore network, confirm `Syncing…`→`Synced`, `Last synced`, records persisted server-side; `failed` retains + `Retry`.
2. **Two-device conflict:** same class/student on two devices offline, mark different statuses, reconnect both, confirm LWW+HLC convergence; instructor/admin edit wins over student; finalized session rejects non-privileged.
3. **Logout wipe:** create local data, logout, confirm IndexedDB `attendease-localfirst` + legacy `AttendEaseOfflineDB` cleared, no token/PII in IDB, `SyncStatus` reset, no stale data; fake/demo login off.
