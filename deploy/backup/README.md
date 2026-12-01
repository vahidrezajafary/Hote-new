# Private backup worker

The super-admin Backup panel requires this host worker. It is not a public HTTP service and has no TCP listener. The application authenticates every request with the existing installer ACL, then forwards through `/run/ely-backup/service.sock` using the server-only control credential. Never expose the socket to unrelated containers or publish its archives.

Install service.py at /opt/ely/backup/service.py and the supplied systemd unit under /etc/systemd/system/. Bind mount `/run/ely-backup:/run/ely-backup:ro` into this installation's application container. The standard deployment uses UID 1000 for the app. Each independent installation needs a distinct socket directory, archive directory, control credential, project name, and systemd service. Configuration is available through ELY_BACKUP_ROOT, ELY_BACKUP_SOCKET, ELY_INSTANCE, ELY_PROJECT and ELY_DATABASE.

Archives contain a consistent pg_dump and filesystem snapshot, signed manifest, configuration, translations and bundled assets. Application writers are stopped during the snapshot and restarted before compression. They contain private guest records and credentials. Archive downloads must never be placed in a public static folder.

Restore is deliberately restricted to the same installation, control key and exact application image. It first verifies archive paths, signature, manifest and checksums, then actually restores the database into an isolated staging database. Confirmation takes a fresh safety snapshot before replacing the active database and data directories. Previous database and storage directories are retained. Printing agents are revoked and pending/leased jobs marked failed to prevent duplicate physical output; re-pair printers after restore.

These archives are not a cross-server migration wizard. Preserve the instance encryption configuration for manual disaster recovery. Image binaries and OS are not included. Do not remove rollback directories until the restored instance is verified. Recovery from host power loss during database/directory replacement requires an operator; do not blindly retry a partially completed restore.
