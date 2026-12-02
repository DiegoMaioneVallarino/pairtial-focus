import { useOperationsContext } from '../features/dashboard/OperationsContext';
import { CommitMosaic } from '../features/pearl/CommitMosaic';
import { DailyOverview } from '../features/dashboard/components/DailyOverview';
import { GoalJourneyCard } from '../features/dashboard/components/GoalJourneyCard';
import { DailyStreakCard } from '../features/dashboard/components/DailyStreakCard';
import { ProjectsOverview } from '../features/dashboard/components/ProjectsOverview';
import { UpcomingReminders } from '../features/dashboard/components/UpcomingReminders';
import { FocusTimer } from '../features/activity/components/FocusTimer';
import { DashboardTasksCard } from '../features/dashboard/components/DashboardTasksCard';
import { DevelopmentCharts } from '../features/dashboard/components/DevelopmentCharts';
import { DevelopmentActivity } from '../features/pearl/DevelopmentActivity';
import '../features/dashboard/DashboardPage.css';
import '../features/dashboard/components/DashboardPage.css';
import './DashboardPage.css';
export function DashboardPage(){const {projectId}=useOperationsContext();const scope=projectId??undefined;return <div className="sf-dashboard sf-dashboard-v2 pf-dashboard-final"><DailyOverview projectId={scope}/><div className="pf-dashboard-layout"><div className="pf-focus"><FocusTimer key={scope??"general"} defaultProjectId={scope}/></div><div className="pf-journey"><GoalJourneyCard projectId={scope}/></div><div className="pf-side"><DailyStreakCard projectId={scope}/><UpcomingReminders projectId={scope}/><CommitMosaic projectId={scope}/></div><div className="pf-projects"><ProjectsOverview projectId={scope}/></div><div className="pf-history"><DevelopmentActivity projectId={scope}/></div><div className="pf-tasks"><DashboardTasksCard projectId={scope}/></div><DevelopmentCharts projectId={scope}/></div></div>}
