// NATSOFT Race Timing System – XML Leaderboard Feed types (September 2024)

// ─── Shared primitives ────────────────────────────────────────────────────────

export type YesNo = "Y" | "N";

export type EventStatus = "WaitStart" | "Green" | "Red" | "Yellow" | "Checkered" | "Ended";
export type FlagStatus = "Green" | "Red" | "Yellow" | "Checkered" | "End";
export type SubStatus = "" | "SafetyCar" | "FCY";

export type MeetingType = "Cars" | "Bikes" | "Karts" | "Speedboats";
export type Discipline = "Circuit" | "Speedway";
export type PolePosition = "L" | "R";
export type LinkType = "" | "All";

export type EventType =
  | "Practice"
  | "Qualify"
  | "OverrideQual"
  | "Race"
  | "Regularity"
  | "SprintRelay"
  | "HillClimb";

export type EventOption =
  | "None"
  | "GoalLap"
  | "6Hour"
  | "RegRelay"
  | "10Hour"
  | "Handicap"
  | "Standing"
  | "TotalTime"
  | "PenHide"
  | "Drag"
  | "2ndFast"
  | "3rdFast";

export type MultiPart = "No" | "Yes" | "Ind" | "Rem";
export type SingleDriver = "Default" | "Yes" | "No";
export type ApplyPoints = "No" | "Yes" | "Share";

export type CounterType = "Time" | "Laps" | "Elapsed" | "CountDown" | "CountPit" | "Blank";

export type RecordType = "full" | "part";

export type PosLineType =
  | "Pos1" | "Pos2" | "Pos3" | "Pos4" | "Pos5" | "Pos6" | "Pos7"
  | "Int1" | "Int2";

export type SCutCHopType = "" | "S" | "C";

/** Passing type codes as defined in the spec */
export type PassingType =
  | 1   // Main line crossing
  | 41  // Main line speed crossing
  | 2   // Main line in pit lane crossing
  | 3   // Pit entry line crossing
  | 4   // Pit exit line crossing
  | 5   // Intermediate#1 crossing
  | 45  // Intermediate#1 speed crossing
  | 6   // Intermediate#2 crossing
  | 46  // Intermediate#2 speed crossing
  | 11  // Manual entry on main line
  | 20  // Manual entry on main line in pit lane crossing
  | number; // 61-64 CurbHop, 65-69 ShortCut, 71-77 PosLine, 81-87 PosLine speed

export type PassingActive = "Active" | "InvalidTime" | "Seen" | "Exclude" | "NonActive";

export type PitLaneFlag = "P" | "G" | "S" | "T" | "";
export type TyreType = "" | "Hardest" | "Softest" | "Wet";
export type LapRecordType = "Race" | "Practice";

export type LastLine = "M" | "1" | "2";

// ─── Packet header ────────────────────────────────────────────────────────────

export interface PacketHeader {
  /** Total bytes in the packet payload (excludes the 10-byte header). */
  payloadLength: number;
  /** Prior packet ID ('=' means this is the first packet). */
  prevId: string;
  /** Next packet ID ('=' means this is the last packet). */
  nextId: string;
}

// ─── Root node meta ───────────────────────────────────────────────────────────

export interface RootMeta {
  /** Time of day when packet sent (seconds since Jan 1 1970). */
  TOD: number;
  /** Document sequence number. */
  Seq: number;
}

// ─── Meeting ──────────────────────────────────────────────────────────────────

export interface Meeting {
  /** Meeting date in days since year 0000. */
  Date: number;
  /** Meeting description (60 chars). */
  Description: string;
  /** Text shown at the bottom of reports (60 chars). */
  ReportBottom: string;
  Type: MeetingType;
  Discipline: Discipline;
  /** GMT hour offset. */
  GMTHours: number;
  /** GMT minute offset. */
  GMTMinutes: number;
  LinkType: LinkType;
}

// ─── Track ────────────────────────────────────────────────────────────────────

export interface PosLine {
  /** Position line ID (1-9). */
  ID: number;
  Type: PosLineType;
  /** Line passing type (Int1=5, Int2=6, position lines 71-77). */
  PassType: number;
  SCutCHopType: SCutCHopType;
  /** Shortcut/curbhop description. */
  SCutCHopDesc: string;
  /** Distance from main line in meters. */
  FromMain: number;
}

export interface ShortCut {
  /** Short cut line ID (1-4). */
  ID: number;
  Description: string;
}

export interface CurbHop {
  /** Curb hop line ID (1-4). */
  ID: number;
  Description: string;
}

export interface PitMain {
  /** Passing line type (2). */
  PassType: 2;
  /** Distance from main line in meters. */
  FromMain: number;
}

export interface PitExit {
  /** Passing line type (4). */
  PassType: 4;
  /** Distance from main line in meters. */
  FromMain: number;
}

export interface PitEntry {
  /** Passing line type (3). */
  PassType: 3;
  /** Distance from main line in meters. */
  FromMain: number;
}

export interface Track {
  /** Track code (4 chars). */
  Code: string;
  /** Track name (40 chars). */
  Name: string;
  /** Track length in km. */
  Length: number;
  /** Minimum impossible lap time in seconds. */
  MinLapSecs: number;
  Short1stLap: YesNo;
  PolePos: PolePosition;
  /** Drive-through penalty seconds. */
  DriveThruSecs: number;
  /** Pit speed maximum. */
  PitSpeed: number;
  /** Pit length in meters. */
  PitLength: number;
  /** Number of intermediate lines (0-2). */
  IntLines: number;
  /** Number of position lines including intermediate lines (0-9). */
  PosLines: number;
  /** Intermediate 1 is position line (1-9). */
  PosInt1: number;
  /** Intermediate 2 is position line (1-9). */
  PosInt2: number;
  /** Safety car pit exit position line (1-9). */
  SCarPitExit: number;
  /** Safety car pit entry position line (1-9). */
  SCarPitEntry: number;
  PosLine?: PosLine[];
  ShortCut?: ShortCut[];
  CurbHop?: CurbHop[];
  PitMain?: PitMain;
  PitExit?: PitExit;
  PitEntry?: PitEntry;
}

// ─── Event ────────────────────────────────────────────────────────────────────

export interface Event {
  /** Event code (3 chars). */
  Code: string;
  /** Code for reports (3 chars). */
  ReportCode: string;
  /** Series code of first category (8 chars). */
  Series: string;
  /** Description line 1 (60 chars). */
  Description1: string;
  /** Description line 2 (60 chars). */
  Description2: string;
  Type: EventType;
  Option: EventOption;
  MultiPart: MultiPart;
  MultiPartDrop: number;
  ExCombined: YesNo;
  ApplyPoints: ApplyPoints;
  /** Code for meeting points report (3 chars). */
  PointsCode: string;
  /** Code for first category series points report (3 chars). */
  SeriesPointsCode: string;
  SingleDriver: SingleDriver;
  /** Scheduled date in days since year 0000. */
  ScheduledDate: number;
  /** Scheduled start time. */
  ScheduledStart: number;
  /** Scheduled end time. */
  ScheduledEnd: number;
  /** Number of laps. */
  Laps: number;
  Laps1stHalf: number;
  /** Number of seconds for 1st session. */
  Seconds: number;
  Sess1SubParts: number;
  /** Number of seconds for 2nd session or break. */
  BreakSeconds: number;
  /** Number of seconds for 3rd session or 2nd session. */
  SecondSeconds: number;
  /** Number of laps for 3rd session (1=Shootout). */
  SecondLaps: number;
  /** Pit close time – 1st half. */
  PitCloseTime1st: number;
  /** Pit close minutes – 2nd half. */
  PitCloseTime2nd: number;
  /** Pit lane close after minutes – 2nd half. */
  PitAfterCloseTime2nd: number;
  ShowDNS: YesNo;
  /** Show curb hops (No, Yes, Password). */
  ShowCurbHops: string;
  /** Show shortcuts (No, Yes, Password). */
  ShowShortCut: string;
  Tyre: string;
  DisablePitMain: YesNo;
  NumCompShowDispTop: number;
  ScrollAll: YesNo;
  RedStopClock: YesNo;
  RedMaxSeconds: number;
  /** Lap record category ID starting at 0. */
  LapRecCategory: number;
  LapRecType: LapRecordType;
  /** Lap record time in seconds. */
  LapRecTime: number;
  /** Lap record date in days since year 0000. */
  LapRecDate: number;
  /** Lap record driver name (20 chars). */
  LapRecDriver: string;
  /** Lap record state (3 chars). */
  LapRecState: string;
  /** Lap record vehicle (20 chars). */
  LapRecVehicle: string;
}

// ─── CategoryList ─────────────────────────────────────────────────────────────

export interface CategoryClass {
  /** Class ID (3 chars). */
  ID: string;
  /** Description (60 chars). */
  Description: string;
}

export interface Category {
  /** Category ID starting at 0. */
  ID: number;
  /** Category code (8 chars). */
  Code: string;
  /** Series code (8 chars). */
  Series: string;
  /** Code for series points report (3 chars). */
  SeriesPointsCode: string;
  /** Description (60 chars). */
  Description: string;
  Type: MeetingType;
  /** Number of competitors on grid row 1 (default 2). */
  GridRow1: number;
  /** Number of competitors on grid row 2 (default 2). */
  GridRow2: number;
  PolePos: PolePosition;
  FIARules: YesNo;
  PointsPerClass: YesNo;
  /** Display class points (N, Y, E). */
  DispClassPoints: string;
  SingleDriver: YesNo;
  /** Mask red flag times (Def, No, Yes). */
  MaskRedFlagTimes: string;
  ShortCut: YesNo;
  CurbHop: YesNo;
  /** Number of curb hops for highlight. */
  CurbHopNum: number;
  PitStopTime: YesNo;
  /** Has Motec interface. */
  Motec: YesNo;
  /** Hardest tyre code (2 chars). */
  TyreHardestCode: string;
  /** Softest tyre code (2 chars). */
  TyreSoftestCode: string;
  /** Wet tyre code (2 chars). */
  TyreWetCode: string;
  PitSpeed: number;
  LapRecType: LapRecordType;
  LapRecTime: number;
  LapRecDate: number;
  LapRecDriver: string;
  LapRecState: string;
  LapRecVehicle: string;
  ColourRed: number;
  ColourGreen: number;
  ColourBlue: number;
  Class?: CategoryClass | CategoryClass[];
}

export interface CategoryList {
  Category: Category | Category[];
}

// ─── CompetitorList ───────────────────────────────────────────────────────────

export interface Driver {
  /** Driver ID starting at 1. */
  ID: number;
  Number: number;
  /** Driver code (3 chars). */
  Code: string;
  /** Driver export code (3 chars). */
  ExportCode: string;
  /** Driver abbreviated name (5 chars). */
  AbbrevName: string;
  /** Driver name (20 chars). */
  Name: string;
  /** Driver state (3 chars). */
  State: string;
  Transmitter: number;
  Active: YesNo;
}

export interface Competitor {
  /** Competitor ID starting at 1. */
  ID: number;
  /** Category ID. */
  Category: number;
  /** Competitor code (3 chars). */
  Code: string;
  /** Class (3 chars). */
  Class: string;
  /** Competitor number to display (3 chars). */
  Number: string;
  Transmitter: number;
  /** Sponsor name (30 chars). */
  Sponsor: string;
  /** Vehicle description (20 chars). */
  Vehicle: string;
  /** Vehicle group (4 chars). */
  VehGroup: string;
  /** Vehicle engine capacity (5 chars). */
  Capacity: string;
  LapRecPoints: YesNo;
  TeamCode: string;
  TeamName: string;
  Driver?: Driver | Driver[];
}

export interface CompetitorList {
  Category: Competitor | Competitor[];
}

// ─── Grid ─────────────────────────────────────────────────────────────────────

export interface GridPosition {
  /** Position line number. */
  Line: number;
  /** Competitor ID (0 = empty). */
  Comp: number;
}

export interface Grid {
  Position: GridPosition | GridPosition[];
}

// ─── PointsSeries ─────────────────────────────────────────────────────────────

export interface SeriesPosition {
  Line: number;
  Category: number;
  /** Driver code (3 chars). */
  Code: string;
  Class: string;
  Name: string;
  Penalty: number;
  OtherRounds: number;
  ThisRound: number;
  Dropped: number;
  Total: number;
}

export interface PointsSeries {
  /** Number of positions. */
  Lines: number;
  Position: SeriesPosition | SeriesPosition[];
}

// ─── PointsTeam ───────────────────────────────────────────────────────────────

export interface TeamPosition {
  Line: number;
  Category: number;
  /** Team code (3 chars). */
  Code: string;
  /** Team name (30 chars). */
  Name: string;
  Penalty: number;
  OtherRounds: number;
  ThisRound: number;
  Dropped: number;
  Total: number;
}

export interface PointsTeam {
  /** Number of positions. */
  Lines: number;
  Position: TeamPosition | TeamPosition[];
}

// ─── Heartbeat ────────────────────────────────────────────────────────────────

export interface Heartbeat {
  Status: EventStatus;
  SubStatus: SubStatus;
  TrackTemp: number;
}

// ─── Message ──────────────────────────────────────────────────────────────────

export interface Message {
  /** Race control message. */
  Control: string;
  /** Corporate message (not currently supported). */
  Corporate: string;
}

// ─── Counters ─────────────────────────────────────────────────────────────────

export interface Counters {
  Type: CounterType;
  Count: number;
  /** Elapsed time in seconds. */
  Elapsed: number;
  /** Red flag stop time in seconds. */
  RedStopTime: number;
  Status: EventStatus;
  SubStatus: SubStatus;
  TrackTemp: number;
}

// ─── Status ───────────────────────────────────────────────────────────────────

export interface Status {
  Status: EventStatus;
  SubStatus: SubStatus;
  /** Time of day of status event (seconds since Jan 1 1970). For Green this is the event start. */
  Time: number;
  /** Event replay adjustment (0 unless replaying). */
  ReplayAdj: string;
  /** Event code. */
  Event: string;
  PartNumber: number;
  SubPart: number;
}

// ─── Flag ─────────────────────────────────────────────────────────────────────

export interface Flag {
  Status: FlagStatus;
  SubStatus: SubStatus;
  /** Time of day of flag event (seconds since Jan 1 1970). */
  Time: number;
  Event: string;
  PartNumber: number;
  SubPart: number;
  Ignore1stCrossing: YesNo;
}

// ─── Fastest ──────────────────────────────────────────────────────────────────

export interface Fastest {
  Type: RecordType;
  LapComp: number;
  LapDriv: number;
  LapTime: number;
  Int1Comp: number;
  Int1Driv: number;
  Int1Time: number;
  Int2Comp: number;
  Int2Driv: number;
  Int2Time: number;
  Sec1Comp: number;
  Sec1Driv: number;
  Sec1Time: number;
  Sec2Comp: number;
  Sec2Driv: number;
  Sec2Time: number;
  Sec3Comp: number;
  Sec3Driv: number;
  Sec3Time: number;
}

// ─── Seen / Passing ───────────────────────────────────────────────────────────

export interface Passing {
  Status: EventStatus;
  SubStatus: SubStatus;
  /** Competitor ID, or one of 'Safety', 'Course', 'Medical', 'Recovery'. */
  ID: number | string;
  Transmitter: number;
  Type: PassingType;
  /** Time of day (seconds since Jan 1 1970). */
  Time: number;
  Sector: number;
  Active: PassingActive;
}

export type Seen = Passing;

// ─── Leaderboard ─────────────────────────────────────────────────────────────

export interface LeaderboardDetail {
  /** Always "All" at present. */
  Driv: string;
  LineAtTop: number;
  LastLap: number;
  LastTime: number;
  /** Last lap time of day. */
  LastTOD: number;
  Part: number;
  SubPart: number;
  LastInt1Time: number;
  LastInt2Time: number;
  LastSec1Time: number;
  LastSec2Time: number;
  LastSec3Time: number;
  LastLine: LastLine;
  LastPit: YesNo;
  LapsLastPit: number;
  LapsDriverChg: number;
  LapsDriver: number;
  FastLap: number;
  FastTyre: string;
  FastTime: number;
  FastTOD: number;
  FastLapInt1Time: number;
  FastLapInt2Time: number;
  FastInt1Time: number;
  FastInt2Time: number;
  FastSec1Time: number;
  FastSec2Time: number;
  FastSec3Time: number;
  RaceTime: number;
  PenSecNotApp: number;
  GapLeadLap: number;
  GapLeadTime: number;
  GapNextLap: number;
  GapNextTime: number;
  LiveGapLeadLap: number;
  LiveGapLeadTime: number;
  LiveGapNextLap: number;
  LiveGapNextTime: number;
  CPSTotal: number;
  CPS1: number;
  CPS2: number;
  CPS3: number;
  CPS4: number;
  CPSUndef: number;
  PointsMeeting: number;
  LivePointsMeeting: number;
  OutLap: YesNo;
  PitStops: number;
  PitStopTime: number;
  PitLaneFlag: PitLaneFlag;
  /** Pit lane in time of day. */
  PitLaneIn: number;
  PitLaneTime: number;
  /** Speed trap kph. */
  SpeedTrap: number;
  LastPos1Time: number;
  LastPos2Time: number;
  LastPos3Time: number;
  LastPos4Time: number;
  LastPos5Time: number;
  LastPos6Time: number;
  LastPos7Time: number;
  LastPos8Time: number;
  LastPos9Time: number;
  /** Last line passed (M=Main or pit main, 1-9=Position, blank). */
  LastPosLine: string;
  CurbHop: YesNo;
  CurbHopNum: number;
  ShortCut: YesNo;
  ShortCutNum: number;
  /** Information flags (e.g. 'S' for soft tyre). */
  Info: string;
  InfoLaps: number;
  Tyre: string;
  TyreType: TyreType;
  TyreHardestLaps: number;
  TyreSoftestLaps: number;
  TyreWetLaps: number;
  ADRStatus: string;
  /** Regularity nominated time. */
  RegNomTime: number;
  RegLastPoints: number;
  RegTotalPoints: number;
  HCapAverage: number;
  HCapDiff: number;
  BestStandSess: string;
  BestStandTime: string;
  BestFlySess: string;
  BestFlyTime: string;
  BestTotalTime: string;
}

export interface LeaderboardPosition {
  Line: number;
  LiveLine: number;
  /** Position to display (e.g. 'DNS'). */
  Pos: string;
  LivePos: string;
  Comp: number;
  Driv: number;
  TrackComp: number;
  Detail?: LeaderboardDetail;
}

export interface Leaderboard {
  Type: RecordType;
  /** Number of positions. */
  Lines: number;
  Position: LeaderboardPosition | LeaderboardPosition[];
}

// ─── Sectors ──────────────────────────────────────────────────────────────────

export interface SectorDetail {
  Line: number;
  ID: number;
  /** Competitor ID or 'Safety', 'Course', 'Medical', 'Recovery'. */
  Comp: number | string;
  /**
   * Position line number 0-12.
   * 0=Main, 1=PitIn, 2=PitMain, 3=PitExit, 4-12=pos1-9
   */
  Pos: number;
  Type: number;
  /**
   * Dynamic fields keyed by position line index (0-12):
   * TOD0-TOD12, Time0-Time12, FPos0-FPos12, TPos0-TPos12,
   * Move0-Move12, Yellow0-Yellow12, Blue0-Blue12
   */
  [key: string]: number | string;
}

export interface Sectors {
  Type: RecordType;
  Lines: number;
  Detail: SectorDetail | SectorDetail[];
}

// ─── JSON output envelopes ────────────────────────────────────────────────────

export interface FullRootPayload {
  tag: string;
  data: Record<string, unknown>;
}

export interface NewChildPayload {
  tag: string;
  root_tag: string;
  root_meta: Record<string, unknown>;
  data: Record<string, unknown>;
}
