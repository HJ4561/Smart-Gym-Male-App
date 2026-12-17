import { useLocalSearchParams } from 'expo-router';
import { CoachCoursesScreen } from '../(tabs)/courses';

// /coach/courses/:id (from a notification) opens that course.
export default function CoachCourse() {
  const { courseId } = useLocalSearchParams();
  return <CoachCoursesScreen courseId={courseId} />;
}
