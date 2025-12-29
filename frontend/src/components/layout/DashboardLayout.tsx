import { useEffect, useState } from 'react';
import { useNavigate, Outlet, Link, useLocation } from 'react-router-dom';
import { Video, History, LogOut, ImageIcon, User, Settings, LayoutDashboard, Menu, X, Plus, Maximize2, Eraser, Shield, ChevronDown, ChevronRight, Users, Coins, FileText, Ticket, DollarSign, ListOrdered } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';

export function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout, fetchUser } = useAuthStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState<string[]>(['generation']);

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

  const toggleMenu = (menu: string) => {
    setOpenMenus(prev => prev.includes(menu) ? prev.filter(m => m !== menu) : [...prev, menu]);
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    } else {
      fetchUser();
    }
  }, [isAuthenticated, navigate, fetchUser]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isMobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const commonItems = [
    { to: '/dashboard/profile', icon: User, label: 'Профиль' },
    { to: '/dashboard/settings', icon: Settings, label: 'Настройки' },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r bg-card hidden lg:block">
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center border-b px-6">
            <span className="text-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
              MoyAI
            </span>
          </div>

          <nav className="flex-1 space-y-1 p-4 overflow-y-auto">
            {/* Генерация - раскрывающееся меню */}
            <CollapsibleMenu
              icon={<Video size={20} />}
              label="Генерация"
              isOpen={openMenus.includes('generation')}
              onToggle={() => toggleMenu('generation')}
            >
              
              <NavLink to="/dashboard/videos" icon={<Video size={18} />}>Создать видео</NavLink>
              <NavLink to="/dashboard/images" icon={<ImageIcon size={18} />}>Создать изображение</NavLink>
              <NavLink to="/dashboard/history" icon={<History size={18} />}>История запросов</NavLink>
            </CollapsibleMenu>

            {/* Users - только для админов */}
            {isAdmin && (
              <CollapsibleMenu
                icon={<Users size={20} />}
                label="Users"
                isOpen={openMenus.includes('users')}
                onToggle={() => toggleMenu('users')}
              >
                <NavLink to="admin/users/tokens" icon={<Coins size={18} />}>Токены</NavLink>
                <NavLink to="admin/users/logs" icon={<FileText size={18} />}>Отчеты по логам</NavLink>
                <NavLink to="admin/users/promocodes" icon={<Ticket size={18} />}>Промокоды</NavLink>
              </CollapsibleMenu>
            )}

            {/* Провайдеры - только для админов */}
            {isAdmin && (
              <CollapsibleMenu
                icon={<Shield size={20} />}
                label="Провайдеры"
                isOpen={openMenus.includes('providers')}
                onToggle={() => toggleMenu('providers')}
              >
                <NavLink to="admin/prices" icon={<DollarSign size={18} />}>База цен</NavLink>
                <NavLink to="admin/priorities" icon={<ListOrdered size={18} />}>Приоритеты</NavLink>
              </CollapsibleMenu>
            )}

            <div className="pt-2 border-t mt-2">
              {commonItems.map((item) => (
                <NavLink key={item.to} to={item.to} icon={<item.icon size={20} />}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>

          <div className="border-t p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <User size={20} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name || user.email}</p>
                <p className="text-xs text-muted-foreground">{user.credits} кредитов</p>
              </div>
            </div>
            <Button variant="outline" className="w-full" onClick={handleLogout}>
              <LogOut size={16} className="mr-2" />
              Выйти
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="fixed top-0 left-0 right-0 z-50 h-14 border-b bg-background/95 backdrop-blur lg:hidden">
        <div className="flex h-full items-center justify-between px-4">
          <span className="text-lg font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
            MoyAI
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
              {user.credits} кр.
            </span>
            <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      {/* Mobile Menu */}
      <div className={`fixed top-14 right-0 z-50 h-[calc(100vh-3.5rem)] w-72 bg-background border-l transform transition-transform duration-300 lg:hidden ${isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <CollapsibleMenu icon={<Video size={20} />} label="Генерация" isOpen={openMenus.includes('generation')} onToggle={() => toggleMenu('generation')}>
              
              <MobileNavLink to="/dashboard/videos" icon={<Video size={18} />}>Создать видео</MobileNavLink>
              <MobileNavLink to="/dashboard/images" icon={<ImageIcon size={18} />}>Создать изображение</MobileNavLink>
              <MobileNavLink to="/dashboard/history" icon={<History size={18} />}>История запросов</MobileNavLink>
            </CollapsibleMenu>
            {isAdmin && (
              <CollapsibleMenu icon={<Users size={20} />} label="Users" isOpen={openMenus.includes('users')} onToggle={() => toggleMenu('users')}>
                <MobileNavLink to="admin/users/tokens" icon={<Coins size={18} />}>Токены</MobileNavLink>
                <MobileNavLink to="admin/users/logs" icon={<FileText size={18} />}>Отчеты по логам</MobileNavLink>
                <MobileNavLink to="admin/users/promocodes" icon={<Ticket size={18} />}>Промокоды</MobileNavLink>
              </CollapsibleMenu>
            )}
            {isAdmin && (
              <CollapsibleMenu icon={<Shield size={20} />} label="Провайдеры" isOpen={openMenus.includes('providers')} onToggle={() => toggleMenu('providers')}>
                <MobileNavLink to="admin/prices" icon={<DollarSign size={18} />}>База цен</MobileNavLink>
                <MobileNavLink to="admin/priorities" icon={<ListOrdered size={18} />}>Приоритеты</MobileNavLink>
              </CollapsibleMenu>
            )}
            <div className="pt-2 border-t mt-2">
              {commonItems.map((item) => (
                <MobileNavLink key={item.to} to={item.to} icon={<item.icon size={20} />}>{item.label}</MobileNavLink>
              ))}
            </div>
          </nav>
          <div className="border-t p-4">
            <Button variant="outline" className="w-full h-12" onClick={handleLogout}>
              <LogOut size={18} className="mr-2" />Выйти
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-around h-16 relative">
          <Link to="/dashboard" className={`flex flex-col items-center justify-center flex-1 h-full ${location.pathname === '/dashboard' ? 'text-primary' : 'text-muted-foreground'}`}>
            <LayoutDashboard size={20} /><span className="text-[10px] mt-1 font-medium">Главная</span>
          </Link>
          <Link to="/dashboard/tools/upscaler" className={`flex flex-col items-center justify-center flex-1 h-full ${location.pathname.startsWith('/dashboard/tools/upscaler') ? 'text-primary' : 'text-muted-foreground'}`}>
            <Maximize2 size={20} /><span className="text-[10px] mt-1 font-medium">Upscaler</span>
          </Link>
          <Link to="/dashboard/videos" className="absolute left-1/2 -translate-x-1/2 -top-6 flex items-center justify-center h-14 w-14 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg">
            <Plus size={28} strokeWidth={2.5} />
          </Link>
          <div className="flex-1" />
          <Link to="/dashboard/tools/watermark" className={`flex flex-col items-center justify-center flex-1 h-full ${location.pathname.startsWith('/dashboard/tools/watermark') ? 'text-primary' : 'text-muted-foreground'}`}>
            <Eraser size={20} /><span className="text-[10px] mt-1 font-medium">Watermark</span>
          </Link>
          <Link to="/dashboard/profile" className={`flex flex-col items-center justify-center flex-1 h-full ${location.pathname.startsWith('/dashboard/profile') ? 'text-primary' : 'text-muted-foreground'}`}>
            <User size={20} /><span className="text-[10px] mt-1 font-medium">Профиль</span>
          </Link>
        </div>
      </nav>

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen pt-14 pb-20 px-4 lg:pt-0 lg:pb-0 lg:px-0">
        <div className="mx-auto max-w-7xl lg:px-8 lg:py-8 xl:px-12">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function CollapsibleMenu({ icon, label, isOpen, onToggle, children }: { icon: React.ReactNode; label: string; isOpen: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button onClick={onToggle} className="flex items-center justify-between w-full rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground">
        <div className="flex items-center gap-3">{icon}{label}</div>
        {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>
      {isOpen && <div className="ml-4 mt-1 space-y-1">{children}</div>}
    </div>
  );
}

function NavLink({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  const location = useLocation();
  const isActive = location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to));
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}>
      {icon}{children}
    </Link>
  );
}

function MobileNavLink({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  const location = useLocation();
  const isActive = location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to));
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}>
      {icon}{children}
    </Link>
  );
}
