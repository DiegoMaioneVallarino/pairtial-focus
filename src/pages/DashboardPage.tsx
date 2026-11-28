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
export function DashboardPage(){return <div className="sf-dashboard sf-dashboard-v2 pf-dashboard-final"><DailyOverview/><div className="pf-dashboard-layout"><div className="pf-focus"><FocusTimer/></div><div className="pf-journey"><GoalJourneyCard/></div><div className="pf-side"><DailyStreakCard/><UpcomingReminders/><CommitMosaic/></div><div className="pf-projects"><ProjectsOverview/></div><div className="pf-history"><DevelopmentActivity/></div><div className="pf-tasks"><DashboardTasksCard/></div><DevelopmentCharts/></div></div>}
