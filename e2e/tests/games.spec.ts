import { createChild, expect, test } from "../fixtures";
import { allLessons, type Method, METHODS, playLesson } from "../fixtures/games";

/**
 * Every game type can be finished by the ways it offers (TKT-075): tapping, the keyboard (every
 * control is a real button, so Enter works), and a mouse drag where the game has one. For each
 * activity type the test finds a seeded lesson that contains it through the API, opens that lesson
 * from the child's own screens and plays it to "Lesson complete!". The activity of the type under
 * test is played with the chosen method; any other activity in the same lesson is simply tapped.
 *
 * A touch drag is not tried here (it needs a real device); on the phone-sized projects the drag
 * tests are skipped and the tap way, which is the one touch screens and screen readers use, runs.
 */
for (const [type, methods] of Object.entries(METHODS)) {
  for (const method of methods as Method[]) {
    test(`${type} can be completed by ${method}`, async ({ page, context, parent, isMobile }) => {
      test.skip(
        method === "drag" && isMobile,
        "A mouse drag is for desktop; touch drag needs a real device",
      );
      void parent;
      // Whole lessons are played; WebKit on a busy machine needs more than the usual time.
      test.slow();
      // An older child sees every lesson, so each activity type can be found.
      const child = await createChild(context.request, "Max", "AGE_5");
      const lessons = await allLessons(context.request, child.id);
      const lesson = lessons.find((l) => l.activities.some((a) => a.type === type));
      expect(lesson, `a seeded lesson with a ${type} activity`).toBeDefined();
      await playLesson(page, context.request, lesson!, child.id, type, method);
    });
  }
}
