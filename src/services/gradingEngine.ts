import {
  Assessment,
  CurriculumTP,
  FinalGradeOverride,
  ScoreEntry,
  SemesterType,
  Subject,
  WeightPolicy,
} from '../types';

export interface ComputedSubjectResult {
  subject: Subject;
  formativeAvg: number | null;
  summativeAvg: number | null;
  projectAvg: number | null;
  computedScore: number | null;
  finalScore: number | null;
  autoDescription: string;
  activeDescription: string;
  isManualDescription: boolean;
  tpEvidenceCount: number;
  override?: FinalGradeOverride;
}

export function computeStudentSubjectGrade(params: {
  studentId: string;
  classId: string;
  subject: Subject;
  academicYearId: string;
  semester: SemesterType;
  assessments: Assessment[];
  scores: ScoreEntry[];
  curriculumTP: CurriculumTP[];
  weightPolicy: WeightPolicy;
  overrides: FinalGradeOverride[];
}): ComputedSubjectResult {
  const {
    studentId,
    classId,
    subject,
    academicYearId,
    semester,
    assessments,
    scores,
    curriculumTP,
    weightPolicy,
    overrides,
  } = params;

  const subjectAssessments = assessments.filter(
    (a) =>
      a.classId === classId &&
      a.subjectId === subject.id &&
      a.academicYearId === academicYearId &&
      a.semester === semester
  );

  const formativeScores: number[] = [];
  const summativeScores: number[] = [];
  const projectScores: number[] = [];
  const tpScoreMap = new Map<string, { total: number; count: number }>();

  subjectAssessments.forEach((assessment) => {
    const entry = scores.find(
      (s) => s.assessmentId === assessment.id && s.studentId === studentId
    );
    if (!entry) return;
    const normalized = assessment.maxScore > 0 ? (entry.score / assessment.maxScore) * 100 : entry.score;

    if (assessment.type === 'Formatif' || assessment.type === 'Diagnostik' || assessment.type === 'Lisan') {
      formativeScores.push(normalized);
    } else if (assessment.type === 'Sumatif' || assessment.type === 'Tertulis') {
      summativeScores.push(normalized);
    } else {
      projectScores.push(normalized);
    }

    if (assessment.tpId) {
      const prev = tpScoreMap.get(assessment.tpId) ?? { total: 0, count: 0 };
      tpScoreMap.set(assessment.tpId, {
        total: prev.total + normalized,
        count: prev.count + 1,
      });
    }
  });

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

  const formativeAvg = avg(formativeScores);
  const summativeAvg = avg(summativeScores);
  const projectAvg = avg(projectScores);

  let weightedSum = 0;
  let weightTotal = 0;

  if (formativeAvg !== null) {
    weightedSum += formativeAvg * weightPolicy.formativeWeight;
    weightTotal += weightPolicy.formativeWeight;
  }
  if (summativeAvg !== null) {
    weightedSum += summativeAvg * weightPolicy.summativeWeight;
    weightTotal += weightPolicy.summativeWeight;
  }
  if (projectAvg !== null) {
    weightedSum += projectAvg * weightPolicy.projectPracticeWeight;
    weightTotal += weightPolicy.projectPracticeWeight;
  }

  const computedScore = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : null;

  // Build Kurikulum Merdeka narrative description from highest and lowest TP evidence
  const tpResults: { tp: CurriculumTP; avgScore: number }[] = [];
  tpScoreMap.forEach((val, tpId) => {
    const tp = curriculumTP.find((item) => item.id === tpId);
    if (tp) {
      tpResults.push({ tp, avgScore: val.total / val.count });
    }
  });
  tpResults.sort((a, b) => b.avgScore - a.avgScore);

  let autoDescription = '';
  if (tpResults.length === 0) {
    if (computedScore !== null) {
      autoDescription =
        computedScore >= weightPolicy.kktpThreshold
          ? `Menunjukkan penguasaan yang baik pada mata pelajaran ${subject.name} sesuai capaian pembelajaran.`
          : `Memerlukan pendampingan bertahap untuk mencapai ketuntasan pada mata pelajaran ${subject.name}.`;
    } else {
      autoDescription = 'Belum ada bukti asesmen yang tercatat untuk mata pelajaran ini pada semester berjalan.';
    }
  } else {
    const best = tpResults[0];
    const lowest = tpResults[tpResults.length - 1];
    const cleanText = (txt: string) => txt.charAt(0).toLowerCase() + txt.slice(1).replace(/\.$/, '');

    const masteryPrefix =
      best.avgScore >= 85
        ? 'Menunjukkan penguasaan sangat baik dalam'
        : best.avgScore >= weightPolicy.kktpThreshold
          ? 'Menunjukkan penguasaan baik dalam'
          : 'Mulai berkembang dalam';

    const firstSentence = `${masteryPrefix} ${cleanText(best.tp.description)}.`;

    if (tpResults.length > 1 && lowest.tp.id !== best.tp.id) {
      if (lowest.avgScore < weightPolicy.kktpThreshold) {
        autoDescription = `${firstSentence} Perlu bimbingan lanjutan dalam ${cleanText(lowest.tp.description)}.`;
      } else {
        autoDescription = `${firstSentence} Konsisten juga dalam ${cleanText(lowest.tp.description)}.`;
      }
    } else {
      autoDescription = firstSentence;
    }
  }

  const override = overrides.find(
    (o) =>
      o.studentId === studentId &&
      o.subjectId === subject.id &&
      o.classId === classId &&
      o.academicYearId === academicYearId &&
      o.semester === semester
  );

  const finalScore = override ? override.finalScore : computedScore;
  const isManualDescription = Boolean(override?.isManualDescription && override.manualDescription);
  const activeDescription = isManualDescription
    ? override!.manualDescription!
    : autoDescription;

  return {
    subject,
    formativeAvg: formativeAvg !== null ? Math.round(formativeAvg) : null,
    summativeAvg: summativeAvg !== null ? Math.round(summativeAvg) : null,
    projectAvg: projectAvg !== null ? Math.round(projectAvg) : null,
    computedScore,
    finalScore,
    autoDescription,
    activeDescription,
    isManualDescription,
    tpEvidenceCount: tpResults.length,
    override,
  };
}
