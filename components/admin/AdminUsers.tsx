export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  banned: boolean;
  banReason: string | null;
  avatarUrl: string;
  createdAt: string;
}

export function AdminUsers({
  users,
  currentUserId,
}: {
  users: AdminUserRow[];
  currentUserId: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
      <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.map((row) => {
              const isSelf = row.id === currentUserId;
              return (
                <tr key={row.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={row.avatarUrl}
                        alt=""
                        width={36}
                        height={36}
                        className="rounded-full"
                      />
                      <div>
                        <p className="font-semibold text-stone-900">
                          {row.name}
                          {isSelf ? (
                            <span className="ml-2 rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              You
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-stone-500">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize">{row.role}</td>
                  <td className="px-4 py-3">
                    {row.banned ? (
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                        Banned{row.banReason ? `: ${row.banReason}` : ""}
                      </span>
                    ) : row.emailVerified ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        Verified
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        Unverified
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-stone-500">{row.createdAt}</td>
                </tr>
              );
            })}
          </tbody>
      </table>
    </div>
  );
}
