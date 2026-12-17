import { useLocalSearchParams } from 'expo-router';
import CoursePlayer from '../../../components/CoursePlayer';

export default function PlayerCourse() {
  const { courseId } = useLocalSearchParams();
  return <CoursePlayer key={courseId} courseId={courseId} />;
}
