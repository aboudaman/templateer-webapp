import {
  User, FileText, Briefcase, GraduationCap, Star, Award, Building2, ListChecks,
  StickyNote, Hash, Calendar, Receipt, Flag, Target, Layers, Users, AlertTriangle,
  DollarSign, Activity, CheckCircle2, Clock, BarChart3, UserX, CalendarClock,
  CheckSquare, PenLine, ClipboardList, type LucideIcon,
} from "lucide-react";

const FIELD_ICONS: Record<string, LucideIcon> = {
  contact: User,
  summary: FileText,
  experience: Briefcase,
  education: GraduationCap,
  skills: Star,
  certifications: Award,

  recipientname: User,
  companyname: Building2,
  jobtitle: Briefcase,
  bodyparagraphs: FileText,
  signoff: PenLine,

  details: Receipt,
  payment: DollarSign,
  invoicenumber: Hash,
  issuedate: Calendar,
  duedate: Calendar,
  from: Building2,
  billto: User,
  lineitems: ListChecks,
  taxratepercent: DollarSign,
  notes: StickyNote,
  paymentterms: Receipt,

  projectname: Flag,
  sponsor: User,
  projectmanager: User,
  startdate: Calendar,
  targetenddate: CalendarClock,
  purpose: Target,
  objectives: ListChecks,
  scope: Layers,
  stakeholders: Users,
  milestones: Flag,
  risks: AlertTriangle,
  budget: DollarSign,

  reportingperiod: Calendar,
  preparedby: User,
  overallstatus: Activity,
  accomplishments: CheckCircle2,
  upcomingwork: Clock,
  issuesandrisks: AlertTriangle,
  metrics: BarChart3,

  meetingtitle: Calendar,
  date: Calendar,
  attendees: Users,
  absentees: UserX,
  agendaitems: ListChecks,
  actionitems: CheckSquare,
  nextmeetingdate: CalendarClock,

  roles: Users,
  tasks: ClipboardList,
};

export function getFieldIcon(key: string): LucideIcon {
  return FIELD_ICONS[key.toLowerCase()] ?? FileText;
}

export const CATEGORY_ICONS = {
  Resume: FileText,
  Invoice: Receipt,
  "PM docs": ClipboardList,
} as const;
