import { config as loadEnv } from 'dotenv';
import { readFile } from 'fs/promises';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
import configuration from '../config/configuration';
import { sanitizeContent } from '../modules/courses/content-sanitizer';
import { CourseCategory } from '../modules/courses/entities/course-category.entity';
import { CourseModule, ModuleType } from '../modules/courses/entities/course-module.entity';
import { Course } from '../modules/courses/entities/course.entity';
import { ModuleMaterial } from '../modules/courses/entities/module-material.entity';
import { QuizQuestion } from '../modules/courses/entities/quiz-question.entity';

// Fills the "Advanced 180-Hour TESOL Course" with the written 180-hour course: 14 lesson modules, each followed by
// its 5-question quiz, then a 20-question final exam (29 modules). The content lives in content/tesol-180-course.json,
// generated from the TESOL_180_Hour_Course folder (learner HTML + the instructor-only question bank).
//
// Replaces the course's modules only while they're the empty placeholders seed:courses creates (no content, files
// or questions); refuses otherwise, so nothing an admin wrote is ever deleted. Runs once: a second run sees the
// imported modules and stops. Dry run: DRY_RUN=true.
loadEnv();

interface Question {
  prompt: string;
  options: string[];
  correctIndex: number;
}
interface Quiz {
  title: string;
  durationMinutes: number;
  questions: Question[];
}
interface CourseContent {
  courseSlug: string;
  modules: { title: string; content: string; durationMinutes: number; quiz: Quiz }[];
  finalExam: Quiz;
}

type NewModule =
  | { type: ModuleType.LESSON; title: string; content: string; durationMinutes: number }
  | { type: ModuleType.QUIZ; title: string; durationMinutes: number; questions: Question[] };

function plan(content: CourseContent): NewModule[] {
  const out: NewModule[] = [];
  for (const m of content.modules) {
    out.push({ type: ModuleType.LESSON, title: m.title, content: m.content, durationMinutes: m.durationMinutes });
    out.push({ type: ModuleType.QUIZ, ...m.quiz });
  }
  out.push({ type: ModuleType.QUIZ, ...content.finalExam });
  for (const m of out) {
    if (m.title.length > 200) throw new Error(`Title too long: ${m.title}`);
    if (m.type === ModuleType.QUIZ)
      for (const q of m.questions)
        if (q.options.length !== 4 || q.correctIndex < 0 || q.correctIndex > 3 || q.prompt.length > 1000)
          throw new Error(`Bad question in ${m.title}: ${q.prompt}`);
  }
  return out;
}

async function importCourse(): Promise<void> {
  const dryRun = process.env.DRY_RUN === 'true';
  const content = JSON.parse(
    await readFile(resolve(__dirname, 'content/tesol-180-course.json'), 'utf8'),
  ) as CourseContent;
  const wanted = plan(content);

  const config = configuration();
  const dataSource = new DataSource({
    type: 'postgres',
    url: config.database.url,
    ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
    entities: [CourseCategory, Course, CourseModule, ModuleMaterial, QuizQuestion],
    synchronize: false,
  });
  await dataSource.initialize();

  try {
    await dataSource.transaction(async (tx) => {
      const course = await tx.getRepository(Course).findOne({
        where: { slug: content.courseSlug },
        relations: { modules: { materials: true, questions: true } },
      });
      if (!course) throw new Error(`Course "${content.courseSlug}" not found (run seed:courses first).`);

      if (course.modules.some((m) => m.title === wanted[0].title)) {
        console.log(`"${course.title}" already has the imported modules. Nothing to do.`);
        return;
      }
      const used = course.modules.filter(
        (m) => m.content.trim() !== '' || m.materials.length > 0 || m.questions.length > 0,
      );
      if (used.length) {
        throw new Error(
          `"${course.title}" has modules with content, files or questions; not replacing them: ` +
            used.map((m) => `"${m.title}"`).join(', '),
        );
      }

      const lessons = wanted.filter((m) => m.type === ModuleType.LESSON).length;
      const questions = wanted.reduce((n, m) => n + (m.type === ModuleType.QUIZ ? m.questions.length : 0), 0);
      console.log(
        `${dryRun ? '[dry run] Would replace' : 'Replacing'} ${course.modules.length} empty placeholder modules of ` +
          `"${course.title}" with ${wanted.length} modules (${lessons} lessons, ${wanted.length - lessons} quizzes, ` +
          `${questions} questions).`,
      );
      if (dryRun) return;

      const modules = tx.getRepository(CourseModule);
      await modules.delete({ courseId: course.id });
      for (const [position, m] of wanted.entries()) {
        const saved = await modules.save(
          modules.create({
            courseId: course.id,
            title: m.title,
            type: m.type,
            content: m.type === ModuleType.LESSON ? sanitizeContent(m.content) : '',
            durationMinutes: m.durationMinutes,
            isPreview: false,
            position,
          }),
        );
        if (m.type === ModuleType.QUIZ) {
          await tx.getRepository(QuizQuestion).insert(
            m.questions.map((q, i) => ({
              moduleId: saved.id,
              prompt: q.prompt,
              options: q.options,
              correctIndex: q.correctIndex,
              position: i,
            })),
          );
        }
      }
      console.log('Done.');
    });
  } finally {
    await dataSource.destroy();
  }
}

importCourse().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
