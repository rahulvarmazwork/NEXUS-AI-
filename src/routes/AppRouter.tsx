import React from 'react';
import { useNexus } from '../context/NexusContext';
import { AppShell } from '../components/layout/AppShell';
import { AuthGate } from '../components/auth/AuthGate';
import { AuthPage } from '../pages/Authentication/AuthPages';
import { AccountPage } from '../pages/Authentication/AccountPage';
import { WorkspacePage } from '../pages/Authentication/WorkspacePage';
import { LandingPage } from '../pages/Home/LandingPage';
import { PrivacyPolicyPage } from '../pages/Home/PrivacyPolicyPage';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { ProjectsPage } from '../pages/Tenders/ProjectsPage';
import { TendersPage } from '../pages/Tenders/TendersPage';
import { OpportunitiesPage } from '../pages/Tenders/OpportunitiesPage';
import { EligibilityPage } from '../pages/Tenders/EligibilityPage';
import { DocumentAssistantPage } from '../pages/Tenders/DocumentAssistantPage';
import { CompaniesPage } from '../pages/Companies/CompaniesPage';
import { SuppliersPage } from '../pages/Companies/SuppliersPage';
import { MaterialsPage } from '../pages/Companies/MaterialsPage';
import { ImpactGraphPage } from '../pages/Analytics/ImpactGraphPage';
import { ForecastLabPage } from '../pages/Analytics/ForecastLabPage';
import { AlertsPage, WatchlistsPage } from '../pages/Watchlist/PersonalPages';
import { AdminUsersPage } from '../pages/Settings/AdminUsersPage';
import {
  AuditTrailAdminPage,
  ReviewQueueAdminPage,
  SourcesAdminPage,
} from '../pages/Settings/AdminPages';
import { TraderTerminalPage } from '../pages/Trader/TraderTerminalPage';
import { TraderChartsPage } from '../pages/Trader/TraderChartsPage';
import { RiskCalculatorPage } from '../pages/Trader/RiskCalculatorPage';
import { PortfolioJournalPage } from '../pages/Trader/PortfolioJournalPage';
import { AiTradingAssistantPage } from '../pages/Trader/AiTradingAssistantPage';
import { IntelligenceAgentPage } from '../pages/Agent/IntelligenceAgentPage';
import { SharedConversationPage } from '../pages/Agent/SharedConversationPage';
import { RiskAnalysisPage } from '../pages/Tenders/RiskAnalysisPage';
import { ChecklistsPage } from '../pages/Tenders/ChecklistsPage';
import { CompanyProfilePage } from '../pages/Companies/CompanyProfilePage';
import { FinancialCalculatorPage } from '../pages/Procurement/FinancialCalculatorPage';
import { TenderComparisonPage } from '../pages/Procurement/TenderComparisonPage';
import { SavedTendersPage } from '../pages/Procurement/SavedTendersPage';
import { MarketIntelligencePage } from '../pages/TraderIntelligence/MarketIntelligencePage';
import { HistoricalWinnersPage } from '../pages/TraderIntelligence/HistoricalWinnersPage';
import { CompetitionAnalysisPage } from '../pages/TraderIntelligence/CompetitionAnalysisPage';
import { GovernmentEntitiesPage } from '../pages/Overview/GovernmentEntitiesPage';
import { DepartmentDirectoryPage } from '../pages/Overview/DepartmentDirectoryPage';
import { ProcurementOverviewPage } from '../pages/Overview/ProcurementOverviewPage';
import { Phase1DashboardPage } from '../pages/Phase1/Phase1DashboardPage';
import { Phase1SearchPage } from '../pages/Phase1/Phase1SearchPage';
import { Phase1TenderDetailPage } from '../pages/Phase1/Phase1TenderDetailPage';
import { Phase1ProjectsPage } from '../pages/Phase1/Phase1ProjectsPage';
import { Phase1LibraryPage } from '../pages/Phase1/Phase1LibraryPage';
import { Phase1ChatsPage } from '../pages/Phase1/Phase1ChatsPage';
import { Phase1SettingsPage } from '../pages/Phase1/Phase1SettingsPage';

function WorkspaceRouter({ path, params }: { path: string; params: URLSearchParams }) {
  const promptParam = params.get('prompt') || undefined;

  // Phase 1 Master Workspace Routes (additive — all existing routes preserved)
  if (path === '/workspace-dashboard') return <Phase1DashboardPage />;
  if (path === '/search') return <Phase1SearchPage initialParams={params} />;
  if (path === '/tender' || path.startsWith('/tender/')) {
    const id = path.startsWith('/tender/') ? path.slice('/tender/'.length) : undefined;
    return <Phase1TenderDetailPage tenderId={id} />;
  }
  if (path === '/workspace-projects') return <Phase1ProjectsPage />;
  if (path === '/library') return <Phase1LibraryPage />;
  if (path === '/chats') return <Phase1ChatsPage />;
  if (path === '/settings') return <Phase1SettingsPage />;

  if (path === '/nexus-ai' || path === '/nexus-ai/chat' || path.startsWith('/nexus-ai/chat/')) {
    const threadId = path.startsWith('/nexus-ai/chat/')
      ? path.slice('/nexus-ai/chat/'.length)
      : undefined;
    return <IntelligenceAgentPage initialThreadId={threadId} initialPrompt={promptParam} />;
  }
  if (path === '/agent' || path.startsWith('/agent/')) {
    const threadId = path.startsWith('/agent/') ? path.slice('/agent/'.length) : undefined;
    return <IntelligenceAgentPage initialThreadId={threadId} initialPrompt={promptParam} />;
  }

  // Priority 2: Procurement Tools
  if (path === '/procurement' || path === '/procurement/discovery') {
    return <TendersPage />;
  }
  if (path === '/procurement/documents') {
    return <DocumentAssistantPage />;
  }
  if (path === '/procurement/eligibility') {
    return <EligibilityPage initialTenderId={params.get('tender') || undefined} />;
  }
  if (path === '/procurement/risks') {
    return <RiskAnalysisPage />;
  }
  if (path === '/procurement/bid-prep') {
    return <ChecklistsPage />;
  }
  if (path === '/procurement/calculator') {
    return <FinancialCalculatorPage />;
  }
  if (path === '/procurement/comparison') {
    return <TenderComparisonPage />;
  }
  if (path === '/procurement/saved') {
    return <SavedTendersPage />;
  }
  if (path === '/procurement/alerts') {
    return <AlertsPage />;
  }

  // Priority 3: Trader Intelligence
  if (path === '/trader-intelligence' || path === '/trader-intelligence/markets') {
    return <MarketIntelligencePage />;
  }
  if (path === '/trader-intelligence/winners') {
    return <HistoricalWinnersPage />;
  }
  if (path === '/trader-intelligence/competition') {
    return <CompetitionAnalysisPage />;
  }
  if (path === '/trader-intelligence/opportunities') {
    return <OpportunitiesPage />;
  }
  if (path === '/trader-intelligence/analytics') {
    return <ForecastLabPage />;
  }

  // Priority 4: Overview & Entities
  if (path === '/overview' || path === '/overview/dashboard') {
    return <DashboardPage />;
  }
  if (path === '/overview/entities') {
    return <GovernmentEntitiesPage />;
  }
  if (path === '/overview/departments') {
    return <DepartmentDirectoryPage />;
  }
  if (path === '/overview/procurement') {
    return <ProcurementOverviewPage />;
  }
  if (path === '/overview/notifications') {
    return <AlertsPage />;
  }

  if (path === '/' || path === '/dashboard') {
    return <DashboardPage />;
  }
  if (path === '/projects') {
    return <ProjectsPage />;
  }
  if (path.startsWith('/projects/')) {
    return <ProjectsPage selectedId={path.slice('/projects/'.length)} />;
  }
  if (path === '/tenders') {
    return <TendersPage />;
  }
  if (path.startsWith('/tenders/')) {
    return <TendersPage selectedId={path.slice('/tenders/'.length)} />;
  }
  if (path === '/business/opportunities') {
    return <OpportunitiesPage />;
  }
  if (path === '/business/eligibility') {
    return <EligibilityPage initialTenderId={params.get('tender') || undefined} />;
  }
  if (path === '/risk-analysis') {
    return <RiskAnalysisPage />;
  }
  if (path === '/checklists') {
    return <ChecklistsPage />;
  }
  if (path === '/company-profile') {
    return <CompanyProfilePage />;
  }
  if (path === '/business/document-assistant') {
    return <DocumentAssistantPage />;
  }

  if (path === '/suppliers') {
    return <SuppliersPage />;
  }
  if (path.startsWith('/suppliers/')) {
    return <SuppliersPage selectedId={path.slice('/suppliers/'.length)} />;
  }

  if (path === '/companies') {
    return <CompaniesPage />;
  }
  if (path.startsWith('/companies/')) {
    return <CompaniesPage selectedId={path.slice('/companies/'.length)} />;
  }
  if (path === '/materials') {
    return <MaterialsPage />;
  }
  if (path === '/impact-graph') {
    return <ImpactGraphPage />;
  }
  if (path === '/forecast-lab') {
    return <ForecastLabPage />;
  }
  if (path === '/trader/terminal') {
    return <TraderTerminalPage initialSymbol={params.get('symbol') || undefined} />;
  }
  if (path === '/trader/charts') {
    return <TraderChartsPage initialSymbol={params.get('symbol') || undefined} />;
  }

  if (path === '/trader/risk') {
    const entryParam = params.get('entry');
    const parsedEntry = entryParam ? Number(entryParam) : NaN;
    return (
      <RiskCalculatorPage
        initialEntry={Number.isFinite(parsedEntry) && parsedEntry > 0 ? parsedEntry : undefined}
      />
    );
  }
  if (path === '/trader/portfolio') {
    return <PortfolioJournalPage />;
  }
  if (path === '/trader/assistant') {
    return <AiTradingAssistantPage initialSymbol={params.get('symbol') || undefined} />;
  }
  if (path === '/watchlists') {
    return <WatchlistsPage />;
  }
  if (path === '/alerts') {
    return <AlertsPage />;
  }
  if (path === '/account') {
    return (
      <AuthGate
        title="Sign in to access your account"
        description="View your profile, security settings, MFA setup, connected Google account, and active sessions."
      >
        <AccountPage />
      </AuthGate>
    );
  }
  if (path === '/workspace') {
    return (
      <AuthGate
        title="Sign in to open your private workspace"
        description="Your saved tenders, followed companies, uploaded documents, watchlists, and research notes are stored privately per account."
      >
        <WorkspacePage />
      </AuthGate>
    );
  }
  if (path === '/admin/users') {
    return (
      <AuthGate
        allowedRoles={['administrator']}
        title="Administrator sign in required"
        description="User management, role assignment, and account deletion approvals are restricted to Administrators."
      >
        <AdminUsersPage />
      </AuthGate>
    );
  }
  if (path === '/admin/sources') {
    return (
      <AuthGate
        allowedRoles={['administrator']}
        title="Administrator sign in required"
        description="Source registry controls are restricted to Administrators."
      >
        <SourcesAdminPage />
      </AuthGate>
    );
  }
  if (path === '/admin/review') {
    return (
      <AuthGate
        allowedRoles={['reviewer', 'administrator']}
        title="Reviewer or Administrator access required"
        description="Entity match and verification review queues require Reviewer or Administrator privileges."
      >
        <ReviewQueueAdminPage />
      </AuthGate>
    );
  }
  if (path === '/admin/audit') {
    return (
      <AuthGate
        allowedRoles={['reviewer', 'administrator']}
        title="Reviewer or Administrator access required"
        description="System audit trails require Reviewer or Administrator privileges."
      >
        <AuditTrailAdminPage />
      </AuthGate>
    );
  }

  return <DashboardPage />;
}

export function AppRouter() {
  const { route } = useNexus();
  const [rawPath, queryStr = ''] = route.split('?');
  const path = rawPath || '/dashboard';
  const params = new URLSearchParams(queryStr);
  const tokenParam = params.get('token') || undefined;

  if (path === '/' || path === '/landing') return <LandingPage />;
  if (path === '/privacy') return <PrivacyPolicyPage />;
  if (path === '/login') return <AuthPage mode="login" tokenParam={tokenParam} />;
  if (path === '/register') return <AuthPage mode="register" tokenParam={tokenParam} />;
  if (path === '/forgot-password') return <AuthPage mode="forgot" tokenParam={tokenParam} />;
  if (path === '/reset-password') return <AuthPage mode="reset" tokenParam={tokenParam} />;
  if (path === '/verify-email') return <AuthPage mode="verify" tokenParam={tokenParam} />;
  if (path === '/setup-admin') return <AuthPage mode="bootstrap" tokenParam={tokenParam} />;
  if (path.startsWith('/shared/')) {
    return <SharedConversationPage token={path.slice('/shared/'.length)} />;
  }

  return (
    <AppShell>
      <WorkspaceRouter path={path} params={params} />
    </AppShell>
  );
}
