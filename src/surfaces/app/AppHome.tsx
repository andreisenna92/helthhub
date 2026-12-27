import { useAuth } from '../../lib/auth'
import TeacherHome from '../teacher/TeacherHome'
import StudentHome from '../student/StudentHome'

export default function AppHome() {
  const { role } = useAuth()
  return role === 'teacher' ? <TeacherHome /> : <StudentHome />
}
