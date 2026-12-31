import { GameRoom, StudyRoom } from '../components/RoomFeatures';
import WaterfallBackdrop from '../components/WaterfallBackdrop';
import { useMagneticButtons } from '../hooks/useMagneticButtons';
import PosterHero from '../components/PosterHero';
import CreationsGallery from '../components/CreationsGallery';
import Observatory from '../components/Observatory';
import Lottery from '../components/Lottery';
import '../waterfall.css';

export default function Home() {
  useMagneticButtons();
  return (
    <>
      <WaterfallBackdrop />
      <PosterHero />
      <GameRoom />
      <StudyRoom />
      <CreationsGallery />
      <Observatory />
      <Lottery />
    </>
  );
}
