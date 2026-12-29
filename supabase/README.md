# HiveBuying database update

The production HiveBuying project has applied `migrations/20261229201637_group_management.sql`. The migration supports the previous group and chat write routes during deployment. Existing product-level database counts use aggregate RPCs. The updated Next.js application uses the new group-scoped routes.

The migration preserves existing product-level chats and membership records in legacy groups. New groups match members by product, purchase timeline, country and city. The joining windows expire after 3, 14 or 60 days respectively. Admins can coordinate, complete, cancel or reopen groups from `/admin`. Group-level messages are visible only to members of that group. Removed messages are hidden from buyers and retained for moderator records.

Signup country is recorded from the hosting platform's country header during the first day after registration. Older accounts and requests without country information are reported as Unknown. No historic country is inferred.

The three configured admin accounts must have verified email addresses. Admin access is checked both in Next.js and in PostgreSQL.
