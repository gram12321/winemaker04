import { useGameState } from '@/hooks';
import { buildWeatherReference, createWeatherWeekContext, getWeatherIcon } from '@/lib/features/weather';
import { ResponsiveComparisonTable } from '@/components/ui';

const reference = buildWeatherReference();

export function WeatherTab() {
  const weather = createWeatherWeekContext(useGameState());
  const vineyardIntensities = reference.vineyardMatrix[0]?.intensities ?? [];
  const marketIntensities = reference.marketMatrix[0]?.intensities ?? [];
  const vineyardRows = reference.vineyardMatrix.map((row) => ({
    id: `vineyard-${row.state}`,
    cells: [`${getWeatherIcon(row.state)} ${row.state}`, ...row.intensities.map((cell) => `×${cell.ripenessMultiplier.toFixed(2)} / ×${cell.healthMultiplier.toFixed(2)}`)],
  }));
  const marketRows = reference.marketMatrix.map((row) => ({
    id: `market-${row.state}`,
    cells: [`${getWeatherIcon(row.state)} ${row.state}`, ...row.intensities.map((cell) => `×${cell.priceMultiplier.toFixed(2)} / ×${cell.supplyMultiplier.toFixed(2)}`)],
  }));

  return (
    <div className="space-y-5 text-sm lg:space-y-4">
      <section className="rounded border border-sky-800/40 bg-sky-950/20 p-3">
        <p className="font-medium">Weather reference</p>
        <p className="mt-1">Current: <strong>{getWeatherIcon(weather.state)} {weather.state} ({weather.intensity})</strong></p>
        <p>Next-week forecast: <strong>{getWeatherIcon(weather.forecast.state)} {weather.forecast.state} ({weather.forecast.intensity})</strong> · {weather.forecast.confidence} confidence</p>
        <p>Seasonal outlook: <strong>{weather.seasonalPattern}</strong></p>
      </section>

      <section><p className="font-medium">Vineyard calculation</p><p className="text-slate-500">{reference.formula}</p><p className="mt-1 text-slate-500">{reference.siteRules}</p></section>

      <section>
        <p className="font-medium">Outdoor operations</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-500">
          {reference.operationRules.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </section>

      <section>
        <p className="mb-1 font-medium">Vineyard weather multipliers</p>
        <p className="mb-2 text-xs text-slate-500">Each cell is ripeness / health multiplier applied to the normal weekly seasonal change.</p>
        <ResponsiveComparisonTable
          label="Vineyard weather multipliers"
          columns={['State', ...vineyardIntensities.map((cell) => cell.intensity)]}
          rows={vineyardRows}
        />
      </section>

      <section>
        <p className="mb-1 font-medium">Grape-market derivation</p>
        <p className="mb-2 text-xs text-slate-500">Each cell is the final price / supply multiplier after state pressure and intensity scaling, before the market clamps it.</p>
        <ResponsiveComparisonTable
          label="Grape market weather multipliers"
          columns={['State', ...marketIntensities.map((cell) => cell.intensity)]}
          rows={marketRows}
        />
      </section>

      <section><p className="font-medium">Forecast behavior</p><p className="text-slate-500">{reference.forecastBehavior}</p></section>
      <section><p className="font-medium">Current scope</p><p className="text-slate-500">{reference.scope}</p></section>
    </div>
  );
}
