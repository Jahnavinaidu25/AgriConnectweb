import { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, XCircle } from 'lucide-react';
import {
  Booking,
  BookingStatus,
  Report,
  ReportStatus,
  ServiceCategory,
  ServiceListing,
  UserProfile,
  VerificationStatus,
} from '../types/marketplace';

interface AdminConsoleViewProps {
  users: UserProfile[];
  categories: ServiceCategory[];
  services: ServiceListing[];
  bookings: Booking[];
  reports: Report[];
  onVerifyProvider: (user: UserProfile, status: VerificationStatus) => Promise<void>;
  onToggleServiceActive: (serviceId: string, nextActive: boolean) => Promise<void>;
  onSaveCategory: (cat: {
    id?: string;
    name: string;
    slug: string;
    description: string;
    iconKey: string;
    isActive: boolean;
    sortOrder: number;
    isNew: boolean;
  }) => Promise<void>;
  onResolveReport: (reportId: string, status: ReportStatus, adminNote: string) => Promise<void>;
  onUpdateBookingStatus: (booking: Booking, nextStatus: BookingStatus) => Promise<void>;
  onSeedCatalog: () => Promise<void>;
}

type AdminTab = 'providers' | 'categories' | 'services' | 'bookings' | 'reports';

export function AdminConsoleView({
  users,
  categories,
  services,
  bookings,
  reports,
  onVerifyProvider,
  onToggleServiceActive,
  onSaveCategory,
  onResolveReport,
  onUpdateBookingStatus,
  onSeedCatalog,
}: AdminConsoleViewProps) {
  const [tab, setTab] = useState<AdminTab>('providers');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const providers = users.filter((u) => u.role === 'provider' || u.verificationStatus !== 'none');
  const pendingProviders = providers.filter((p) => p.verificationStatus === 'pending');
  const openReports = reports.filter((r) => r.status === 'open');
  const totalVolume = bookings
    .filter((b) => b.status !== 'cancelled' && b.status !== 'rejected')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const runAdminAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setAdminError(null);
    try {
      await fn();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to complete admin action.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (u: UserProfile, status: VerificationStatus) => {
    await runAdminAction(u.uid, () => onVerifyProvider(u, status));
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCatName.trim();
    if (cleanName.length < 2) {
      setAdminError('Category name must be at least 2 characters.');
      return;
    }
    setBusyId('new_cat');
    setAdminError(null);
    try {
      const rawSlug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const slug = rawSlug.length >= 2 ? rawSlug : `cat_${Date.now().toString(36)}`;
      await onSaveCategory({
        id: slug,
        name: cleanName,
        slug,
        description: newCatDesc.trim() || `${cleanName} agricultural services.`,
        iconKey: 'tractor',
        isActive: true,
        sortOrder: categories.length + 1,
        isNew: true,
      });
      setNewCatName('');
      setNewCatDesc('');
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setAdminError(null);
    try {
      await onSeedCatalog();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to sync catalog.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div>
          <h1 className="text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF]">Administrator Console</h1>
          <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">
            Verify service providers, manage agricultural categories, monitor bookings, and resolve reports.
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeed}
          className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {seeding ? 'Syncing Categories...' : 'Sync 14 Categories'}
        </button>
      </div>

      {adminError && (
        <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl text-xs text-red-800 dark:text-red-200">
          {adminError}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Registered Accounts</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">{users.length}</div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Pending Verifications</div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">
            {pendingProviders.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Bookings Monitored</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">{bookings.length}</div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Gross Booking Value</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-800 dark:text-emerald-300 mt-1">
            ₹{totalVolume.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg w-fit">
        {(
          [
            { id: 'providers', label: `Providers (${providers.length})` },
            { id: 'categories', label: `Categories (${categories.length})` },
            { id: 'services', label: `Listings (${services.length})` },
            { id: 'bookings', label: `Bookings (${bookings.length})` },
            { id: 'reports', label: `Reports (${openReports.length})` },
          ] as { id: AdminTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id
                ? 'bg-emerald-700 text-white'
                : 'text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Accounts & Provider Verification */}
      {tab === 'providers' && (
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8E4] dark:border-[#26362C] text-xs text-[#4A5951] dark:text-[#9BB0A3] bg-[#F7F9F7] dark:bg-[#101914]">
                <th className="py-3 px-4 font-medium">User / Business</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">District</th>
                <th className="py-3 px-4 font-medium">Licence / Permit</th>
                <th className="py-3 px-4 font-medium">Verification</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] text-[#111C16] dark:text-[#EDF5EF]">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                    No user profiles found yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-[#1A2820]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#111C16] dark:text-[#EDF5EF]">
                        {u.businessName || u.displayName}
                      </div>
                      <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{u.displayName}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-xs">{u.role}</td>
                    <td className="py-3 px-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{u.district}</td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      {u.licenceNumber || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      {u.verificationStatus === 'verified' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verified</span>
                        </span>
                      ) : u.verificationStatus === 'pending' ? (
                        <span className="text-amber-700 dark:text-amber-400">Pending Review</span>
                      ) : u.verificationStatus === 'rejected' ? (
                        <span className="text-red-700 dark:text-red-400">Rejected</span>
                      ) : (
                        <span className="text-[#4A5951] dark:text-[#9BB0A3]">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {u.role === 'provider' && u.verificationStatus !== 'verified' && (
                        <button
                          type="button"
                          disabled={busyId === u.uid}
                          onClick={() => handleVerify(u, 'verified')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                      )}
                      {u.role === 'provider' && u.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyId === u.uid}
                          onClick={() => handleVerify(u, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-red-700 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Category Management */}
      {tab === 'categories' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCategory}
            className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                New Category Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g., Greenhouse Setup"
                className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                Description
              </label>
              <input
                type="text"
                maxLength={300}
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short agricultural service description"
                className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={busyId === 'new_cat'}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8E4] dark:border-[#26362C] text-xs text-[#4A5951] dark:text-[#9BB0A3] bg-[#F7F9F7] dark:bg-[#101914]">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] text-[#111C16] dark:text-[#EDF5EF]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1A2820]">
                    <td className="py-3 px-4 font-mono-num text-xs">{cat.sortOrder}</td>
                    <td className="py-3 px-4 font-medium text-[#111C16] dark:text-[#EDF5EF]">{cat.name}</td>
                    <td className="py-3 px-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{cat.description}</td>
                    <td className="py-3 px-4 text-xs">
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === cat.id}
                        onClick={() =>
                          void runAdminAction(cat.id, () =>
                            onSaveCategory({
                              id: cat.id,
                              name: cat.name,
                              slug: cat.slug,
                              description: cat.description,
                              iconKey: cat.iconKey,
                              isActive: !cat.isActive,
                              sortOrder: cat.sortOrder,
                              isNew: false,
                            }),
                          )
                        }
                        className="px-3 py-1 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-md hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer disabled:opacity-50"
                      >
                        {cat.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Service Listings Moderation */}
      {tab === 'services' && (
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8E4] dark:border-[#26362C] text-xs text-[#4A5951] dark:text-[#9BB0A3] bg-[#F7F9F7] dark:bg-[#101914]">
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Provider</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Price</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] text-[#111C16] dark:text-[#EDF5EF]">
              {services.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1A2820]">
                  <td className="py-3 px-4 font-medium text-[#111C16] dark:text-[#EDF5EF]">{svc.title}</td>
                  <td className="py-3 px-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{svc.providerName}</td>
                  <td className="py-3 px-4 text-xs">{svc.categoryName}</td>
                  <td className="py-3 px-4 font-mono-num text-xs">
                    ₹{svc.price.toLocaleString('en-IN')} / {svc.priceUnit}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {svc.isActive ? 'Live' : 'Suspended'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={busyId === svc.id}
                      onClick={() =>
                        void runAdminAction(svc.id, () => onToggleServiceActive(svc.id, !svc.isActive))
                      }
                      className="px-3 py-1 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-md hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer disabled:opacity-50"
                    >
                      {svc.isActive ? 'Suspend' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Booking & Payment Monitor */}
      {tab === 'bookings' && (
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8E4] dark:border-[#26362C] text-xs text-[#4A5951] dark:text-[#9BB0A3] bg-[#F7F9F7] dark:bg-[#101914]">
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Farmer</th>
                <th className="py-3 px-4 font-medium">Provider</th>
                <th className="py-3 px-4 font-medium">Date & Time</th>
                <th className="py-3 px-4 font-medium">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] text-[#111C16] dark:text-[#EDF5EF]">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                    No bookings recorded yet.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1A2820]">
                    <td className="py-3 px-4 font-medium text-[#111C16] dark:text-[#EDF5EF]">{b.serviceTitle}</td>
                    <td className="py-3 px-4 text-xs">{b.farmerName}</td>
                    <td className="py-3 px-4 text-xs">{b.providerName}</td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      {b.scheduledDate} · {b.scheduledTime}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      ₹{b.totalAmount.toLocaleString('en-IN')} ({b.paymentStatus})
                    </td>
                    <td className="py-3 px-4 text-xs capitalize font-medium">{b.status}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void runAdminAction(b.id, () => onUpdateBookingStatus(b, 'accepted'))}
                            className="px-2.5 py-1 text-xs font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void runAdminAction(b.id, () => onUpdateBookingStatus(b, 'rejected'))}
                            className="px-2.5 py-1 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-red-700 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {b.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void runAdminAction(b.id, () => onUpdateBookingStatus(b, 'active'))}
                          className="px-2.5 py-1 text-xs font-medium bg-emerald-700 text-white rounded-md hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                        >
                          Start Work
                        </button>
                      )}
                      {(b.status === 'accepted' || b.status === 'active') && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void runAdminAction(b.id, () => onUpdateBookingStatus(b, 'completed'))}
                          className="px-2.5 py-1 text-xs font-medium bg-[#111C16] dark:bg-emerald-700 text-white rounded-md hover:bg-slate-800 dark:hover:bg-emerald-600 cursor-pointer disabled:opacity-50"
                        >
                          Complete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 5: Reports & Complaints */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-10 text-center text-sm text-[#4A5951] dark:text-[#9BB0A3]">
              No complaints or listing reports filed.
            </div>
          ) : (
            reports.map((rpt) => (
              <div
                key={rpt.id}
                className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                    {rpt.targetType.toUpperCase()} · {rpt.targetId}
                  </span>
                  <span className="uppercase font-medium text-emerald-800 dark:text-emerald-300">{rpt.status}</span>
                </div>
                <p className="text-sm text-[#111C16] dark:text-[#EDF5EF]">{rpt.reason}</p>
                <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Reported by: {rpt.reporterName}</p>

                {rpt.status === 'open' ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      maxLength={400}
                      value={noteDrafts[rpt.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [rpt.id]: e.target.value }))
                      }
                      placeholder="Resolution note..."
                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      disabled={busyId === rpt.id}
                      onClick={() =>
                        void runAdminAction(rpt.id, () =>
                          onResolveReport(rpt.id, 'resolved', noteDrafts[rpt.id] || 'Resolved by admin'),
                        )
                      }
                      className="px-3.5 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rpt.id}
                      onClick={() =>
                        void runAdminAction(rpt.id, () =>
                          onResolveReport(rpt.id, 'dismissed', noteDrafts[rpt.id] || 'Dismissed'),
                        )
                      }
                      className="px-3.5 py-1.5 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : (
                  rpt.adminNote && (
                    <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Admin note: {rpt.adminNote}</p>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
