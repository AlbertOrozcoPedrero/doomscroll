/**
 * The scene for a run's location (bed, bathroom, bus, couch, office), night or morning, with its animations.
 * All scenes share the same design space (SCENE_W × SCENE_H, drawn "slice" to fill the screen), so the
 * phone stage only needs to know where the phone rests in each one.
 */
import { View } from 'react-native';
import type { LocationId } from '../../game/locations';
import type { IconName } from '../Icons';
import type { EventResult } from '../../state/nightStore';
import { BedroomScene, PHONE_REST, TimeOfDay, Weather, WeatherLayer } from '../BedroomScene';
import { BATHROOM_PHONE_REST, BathroomScene } from './BathroomScene';
import { BUS_PHONE_REST, BusScene } from './BusScene';
import { COUCH_PHONE_REST, CouchScene } from './CouchScene';
import { OFFICE_PHONE_REST, OfficeScene } from './OfficeScene';
import { RoomScene } from './RoomScene';

/** Line icon per location (New run screen, week screen button). */
export const LOCATION_ICON: Record<LocationId, IconName> = { bed: 'bed', bathroom: 'bath', bus: 'bus', couch: 'couch', office: 'monitor' };

/** Where the phone lies before the hand picks it up, per location (scene coordinates). */
export const PHONE_RESTS: Record<LocationId, { x: number; y: number }> = {
  bed: PHONE_REST,
  bathroom: BATHROOM_PHONE_REST,
  bus: BUS_PHONE_REST,
  couch: COUCH_PHONE_REST,
  office: OFFICE_PHONE_REST,
};

interface Props {
  location: LocationId;
  width: number;
  height: number;
  weather?: Weather;
  time?: TimeOfDay;
  /** At night in bed: whose room it is (RoomScene.tsx roomOf). None: the drawn one */
  room?: string | null;
  /** Run the scene's animations (weather, drips, the street going by…). Off while you're scrolling. */
  animate?: boolean;
  /** A location event running here (e.g. the door shakes with the knocks) */
  event?: string | null;
  /** Tonight's event once it's over: the aftermath shows in the scene (the TV went dark, a spreadsheet on the screen…) */
  eventResult?: EventResult | null;
}

export function LocationScene({ location, width, height, weather = 'clear', time = 'night', room = null, animate = false, event = null, eventResult = null }: Props) {
  return (
    <View style={{ width, height }} testID={`scene-${location}`}>
      {location === 'bathroom' ? (
        <BathroomScene width={width} height={height} weather={weather} time={time} animate={animate} event={event} />
      ) : location === 'bus' ? (
        <BusScene width={width} height={height} weather={weather} time={time} animate={animate} event={event} />
      ) : location === 'couch' ? (
        <CouchScene width={width} height={height} weather={weather} time={time} animate={animate} event={event} eventResult={eventResult} />
      ) : location === 'office' ? (
        <OfficeScene width={width} height={height} weather={weather} time={time} animate={animate} event={event} eventResult={eventResult} />
      ) : room && time !== 'morning' ? (
        <RoomScene room={room} width={width} height={height} />
      ) : (
        <>
          <BedroomScene width={width} height={height} weather={weather} time={time} />
          {time !== 'morning' && <WeatherLayer width={width} height={height} weather={weather} animate={animate} />}
        </>
      )}
    </View>
  );
}
