/**
 * Fluent System Icons (MIT), drawn as a CSS mask so they take `currentColor`.
 * 16 px Regular by default; Filled only for a completed or active state.
 * Registry: docs/design/icons-fonts-assets.md (ported from the prototype as-is).
 */
import type { CSSProperties } from 'react';
import play16f from '@fluentui/svg-icons/icons/play_16_filled.svg';
import pause16f from '@fluentui/svg-icons/icons/pause_16_filled.svg';
import stop16f from '@fluentui/svg-icons/icons/stop_16_filled.svg';
import check12f from '@fluentui/svg-icons/icons/checkmark_12_filled.svg';
import check16f from '@fluentui/svg-icons/icons/checkmark_16_filled.svg';
import checkCircle16r from '@fluentui/svg-icons/icons/checkmark_circle_16_regular.svg';
import checkCircle16f from '@fluentui/svg-icons/icons/checkmark_circle_16_filled.svg';
import video16r from '@fluentui/svg-icons/icons/video_16_regular.svg';
import video16f from '@fluentui/svg-icons/icons/video_16_filled.svg';
import chevL16 from '@fluentui/svg-icons/icons/chevron_left_16_regular.svg';
import chevR16 from '@fluentui/svg-icons/icons/chevron_right_16_regular.svg';
import chevU16 from '@fluentui/svg-icons/icons/chevron_up_16_regular.svg';
import chevD16 from '@fluentui/svg-icons/icons/chevron_down_16_regular.svg';
import chevD12 from '@fluentui/svg-icons/icons/chevron_down_12_regular.svg';
import settings16 from '@fluentui/svg-icons/icons/settings_16_regular.svg';
import moon16 from '@fluentui/svg-icons/icons/weather_moon_16_regular.svg';
import sun16 from '@fluentui/svg-icons/icons/weather_sunny_16_regular.svg';
import undo16 from '@fluentui/svg-icons/icons/arrow_undo_16_regular.svg';
import reset16 from '@fluentui/svg-icons/icons/arrow_counterclockwise_16_regular.svg';
import dismiss12 from '@fluentui/svg-icons/icons/dismiss_12_regular.svg';
import open16 from '@fluentui/svg-icons/icons/open_16_regular.svg';
import timer16 from '@fluentui/svg-icons/icons/timer_16_regular.svg';
import clock16 from '@fluentui/svg-icons/icons/clock_16_regular.svg';
import bookmark16 from '@fluentui/svg-icons/icons/bookmark_16_regular.svg';
import info16 from '@fluentui/svg-icons/icons/info_16_regular.svg';
import options16 from '@fluentui/svg-icons/icons/options_16_regular.svg';
import filter16 from '@fluentui/svg-icons/icons/filter_16_regular.svg';
import history16 from '@fluentui/svg-icons/icons/history_16_regular.svg';
import eyeOff16 from '@fluentui/svg-icons/icons/eye_off_16_regular.svg';
import book16 from '@fluentui/svg-icons/icons/book_open_16_regular.svg';
import bulb16 from '@fluentui/svg-icons/icons/lightbulb_16_regular.svg';
import add16 from '@fluentui/svg-icons/icons/add_16_regular.svg';
import sub16 from '@fluentui/svg-icons/icons/subtract_16_regular.svg';
import more16 from '@fluentui/svg-icons/icons/more_horizontal_16_regular.svg';
import alertOn16f from '@fluentui/svg-icons/icons/alert_on_16_filled.svg';
import alertOff16 from '@fluentui/svg-icons/icons/alert_off_16_regular.svg';
import forward16 from '@fluentui/svg-icons/icons/arrow_forward_16_regular.svg';
import flag16r from '@fluentui/svg-icons/icons/flag_16_regular.svg';
import flag16f from '@fluentui/svg-icons/icons/flag_16_filled.svg';
import warning16 from '@fluentui/svg-icons/icons/warning_16_regular.svg';
import search16 from '@fluentui/svg-icons/icons/search_16_regular.svg';
import swap16 from '@fluentui/svg-icons/icons/arrow_swap_16_regular.svg';
import grad16 from '@fluentui/svg-icons/icons/hat_graduation_16_regular.svg';
import bulbFil16 from '@fluentui/svg-icons/icons/lightbulb_filament_16_regular.svg';
import bookBulb16 from '@fluentui/svg-icons/icons/book_open_lightbulb_16_regular.svg';
import link16 from '@fluentui/svg-icons/icons/link_16_regular.svg';
import puzzle16 from '@fluentui/svg-icons/icons/puzzle_piece_16_regular.svg';
import hourglass16 from '@fluentui/svg-icons/icons/hourglass_half_16_regular.svg';
import code16 from '@fluentui/svg-icons/icons/code_16_regular.svg';
import bug16 from '@fluentui/svg-icons/icons/bug_16_regular.svg';
import clipTask16 from '@fluentui/svg-icons/icons/clipboard_task_16_regular.svg';
import arrowLeft16 from '@fluentui/svg-icons/icons/arrow_left_16_regular.svg';
import calClock16 from '@fluentui/svg-icons/icons/calendar_clock_16_regular.svg';
import trophy16 from '@fluentui/svg-icons/icons/trophy_16_regular.svg';
import target16 from '@fluentui/svg-icons/icons/target_16_regular.svg';
import fire16 from '@fluentui/svg-icons/icons/fire_16_regular.svg';
import delete16 from '@fluentui/svg-icons/icons/delete_16_regular.svg';
import paint16 from '@fluentui/svg-icons/icons/paint_brush_16_regular.svg';
import tag16 from '@fluentui/svg-icons/icons/tag_16_regular.svg';
import dumbbell16 from '@fluentui/svg-icons/icons/dumbbell_16_regular.svg';
import database16 from '@fluentui/svg-icons/icons/database_16_regular.svg';
import repeat16 from '@fluentui/svg-icons/icons/arrow_repeat_all_16_regular.svg';
import barsUp16 from '@fluentui/svg-icons/icons/data_bar_vertical_ascending_16_regular.svg';

export const icons = {
  play: play16f,
  pause: pause16f,
  stop: stop16f,
  check12: check12f,
  check: check16f,
  checkCircle: checkCircle16r,
  checkCircleFilled: checkCircle16f,
  video: video16r,
  videoFilled: video16f,
  chevronLeft: chevL16,
  chevronRight: chevR16,
  chevronUp: chevU16,
  chevronDown: chevD16,
  chevronDown12: chevD12,
  settings: settings16,
  moon: moon16,
  sun: sun16,
  undo: undo16,
  reset: reset16,
  dismiss: dismiss12,
  open: open16,
  timer: timer16,
  clock: clock16,
  defer: bookmark16,
  info: info16,
  options: options16,
  filter: filter16,
  history: history16,
  blind: eyeOff16,
  lesson: book16,
  hint: bulb16,
  add: add16,
  subtract: sub16,
  more: more16,
  alertOn: alertOn16f,
  alertOff: alertOff16,
  forward: forward16,
  flag: flag16r,
  flagFilled: flag16f,
  warning: warning16,
  database: database16,
  revision: repeat16,
  search: search16,
  swap: swap16,
  graduation: grad16,
  bulbFilament: bulbFil16,
  bookBulb: bookBulb16,
  link: link16,
  puzzle: puzzle16,
  hourglass: hourglass16,
  code: code16,
  bug: bug16,
  problemActions: clipTask16,
  back: arrowLeft16,
  habit: calClock16,
  trophy: trophy16,
  target: target16,
  fire: fire16,
  trash: delete16,
  paint: paint16,
  byTopic: tag16,
  practicing: dumbbell16,
  byLevel: barsUp16,
} as const;

export type IconName = keyof typeof icons;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: CSSProperties;
  className?: string;
}

export function Icon({ name, size = 16, color = 'currentColor', style, className }: IconProps) {
  const url = `url("${icons[name]}")`;
  return (
    <span
      aria-hidden="true"
      data-icon={name}
      className={className}
      style={{
        display: 'inline-block',
        flex: 'none',
        width: size,
        height: size,
        background: color,
        WebkitMask: `${url} center / contain no-repeat`,
        mask: `${url} center / contain no-repeat`,
        ...style,
      }}
    />
  );
}
