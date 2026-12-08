# Learning Center account setup

Teacher sign-in and the original student account retain their secret-words-only login. New student accounts sign in with their unique Student Login ID and password; no student email address is required.

In Teacher Dashboard, use Manage Students to create a student (name, unique login ID, password of at least eight characters), rename a student, reset their password, or deactivate/reactivate their account. Deactivation preserves assignments and progress but denies access to protected learning data. Student account management requires a verified teacher session. Assign selected lessons to one or multiple students with the bulk assignment panel. Use the Student filter to view one student's assignments, progress and weekly routines, or choose All Students.

The `portal-login` Edge Function resolves the matching active profile on the server, then authenticates through Supabase Auth. New accounts use internally generated Auth identifiers. Passwords are not stored in profiles. The service-role key remains on the server. Disable public signups in the Supabase dashboard. Never commit credentials.

The login throttle permits eight attempts in five minutes for each named student; legacy student and teacher logins retain separate role-based limits. The `student-management` Edge Function verifies the caller's Auth token and teacher role before performing privileged Auth operations. Row-level security restricts student data access, including for inactive accounts.

Student assignments govern the dashboard and lesson session checks. Publicly hosted static assets remain readable; GitHub Pages does not itself make a site private. Progress is saved asynchronously; avoid concurrent lesson tabs. Existing account access and database isolation were checked during the December 8, 2026 migration. End-to-end browser sign-in, student creation and password reset require teacher validation.
