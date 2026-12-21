import { withScreenTransition } from '@/components/withScreenTransition';
import Home from '@/components/home';

export default withScreenTransition(HomeScreen, 0);

function HomeScreen() {
  return (
    <Home />
  );
}
