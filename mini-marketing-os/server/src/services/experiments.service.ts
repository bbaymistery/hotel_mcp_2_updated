import { getPrisma } from '../db/prisma.js';
import { computeMetrics, sumRaw } from '../domain/metrics.js';
import { AppError, ERROR_STATUS } from '../errors.js';
import { Prisma, type Experiment, type Metric, type Project, type Variant } from '../generated/prisma/client.js';
import {
  formatUtcDate,
  type CreateExperimentInput,
  type CreateProjectInput,
  type CreateVariantInput,
  type MetricsInput,
} from '../schemas/experiments.schema.js';

// API shapes use snake_case, like the request bodies (`spend_cents`, `primary_metric`).

export interface ProjectDto {
  id: string;
  name: string;
  created_at: string;
}

export interface VariantDto {
  id: string;
  experiment_id: string;
  key: string;
  name: string;
  description: string | null;
}

export interface ExperimentDto {
  id: string;
  project_id: string;
  name: string;
  hypothesis: string;
  primary_metric: Experiment['primaryMetric'];
  status: Experiment['status'];
  decision: string | null;
  created_at: string;
}

export interface ExperimentWithVariantsDto extends ExperimentDto {
  variants: VariantDto[];
}

export interface MetricDto {
  variant_id: string;
  date: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend_cents: number;
  revenue_cents: number;
}

export interface VariantReportDto {
  variant_id: string;
  key: string;
  name: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend_cents: number;
  revenue_cents: number;
  ctr: number | null;
  cpc_cents: number | null;
  cr: number | null;
  cpa_cents: number | null;
  roas: number | null;
}

export interface ExperimentReportDto {
  experiment_id: string;
  primary_metric: Experiment['primaryMetric'];
  variants: VariantReportDto[];
}

function notFound(what: string): AppError {
  return new AppError('NOT_FOUND', ERROR_STATUS.NOT_FOUND, `${what} not found`);
}

/** Prisma error code (e.g. P2002 unique, P2003 foreign key) or null for any other error. */
function prismaErrorCode(err: unknown): string | null {
  return err instanceof Prisma.PrismaClientKnownRequestError ? err.code : null;
}

/**
 * Writes a child row in one round trip: a missing parent shows up as a foreign key violation
 * (P2003) and becomes 404, instead of a separate existence check that could race with the write.
 */
async function withParent<T>(parent: string, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (err) {
    if (prismaErrorCode(err) === 'P2003') throw notFound(parent);
    throw err;
  }
}

function toProjectDto(project: Project): ProjectDto {
  return { id: project.id, name: project.name, created_at: project.createdAt.toISOString() };
}

function toExperimentDto(experiment: Experiment): ExperimentDto {
  return {
    id: experiment.id,
    project_id: experiment.projectId,
    name: experiment.name,
    hypothesis: experiment.hypothesis,
    primary_metric: experiment.primaryMetric,
    status: experiment.status,
    decision: experiment.decision,
    created_at: experiment.createdAt.toISOString(),
  };
}

function toVariantDto(variant: Variant): VariantDto {
  return {
    id: variant.id,
    experiment_id: variant.experimentId,
    key: variant.key,
    name: variant.name,
    description: variant.description,
  };
}

function toMetricDto(metric: Metric): MetricDto {
  return {
    variant_id: metric.variantId,
    date: formatUtcDate(metric.date),
    impressions: metric.impressions,
    clicks: metric.clicks,
    conversions: metric.conversions,
    spend_cents: metric.spendCents,
    revenue_cents: metric.revenueCents,
  };
}

export async function createProject(input: CreateProjectInput): Promise<ProjectDto> {
  const project = await getPrisma().project.create({ data: { name: input.name } });
  return toProjectDto(project);
}

export async function listProjects(): Promise<ProjectDto[]> {
  const projects = await getPrisma().project.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  return projects.map(toProjectDto);
}

export async function createExperiment(projectId: string, input: CreateExperimentInput): Promise<ExperimentDto> {
  // Always DRAFT on create (schema default); status changes are not part of this API.
  const experiment = await withParent('Project', () =>
    getPrisma().experiment.create({
      data: {
        projectId,
        name: input.name,
        hypothesis: input.hypothesis,
        primaryMetric: input.primary_metric,
      },
    }),
  );
  return toExperimentDto(experiment);
}

export async function getExperiment(id: string): Promise<ExperimentWithVariantsDto> {
  const experiment = await getPrisma().experiment.findUnique({
    where: { id },
    include: { variants: { orderBy: { key: 'asc' } } },
  });
  if (!experiment) throw notFound('Experiment');
  return { ...toExperimentDto(experiment), variants: experiment.variants.map(toVariantDto) };
}

export async function createVariant(experimentId: string, input: CreateVariantInput): Promise<VariantDto> {
  try {
    const variant = await withParent('Experiment', () =>
      getPrisma().variant.create({
        data: {
          experimentId,
          key: input.key,
          name: input.name,
          description: input.description,
        },
      }),
    );
    return toVariantDto(variant);
  } catch (err) {
    if (prismaErrorCode(err) === 'P2002') {
      throw new AppError('CONFLICT', ERROR_STATUS.CONFLICT, 'Variant key already exists in this experiment', {
        key: input.key,
      });
    }
    throw err;
  }
}

/** Upsert: one row per variant per day; writing the same day again replaces the numbers. */
export async function upsertMetrics(variantId: string, date: Date, input: MetricsInput): Promise<MetricDto> {
  const values = {
    impressions: input.impressions,
    clicks: input.clicks,
    conversions: input.conversions,
    spendCents: input.spend_cents,
    revenueCents: input.revenue_cents,
  };
  const metric = await withParent('Variant', () =>
    getPrisma().metric.upsert({
      where: { variantId_date: { variantId, date } },
      create: { variantId, date, ...values },
      update: values,
    }),
  );
  return toMetricDto(metric);
}

/** Per-variant summed raw totals plus computed ratios (computed here, never stored). */
export async function getExperimentReport(id: string): Promise<ExperimentReportDto> {
  const experiment = await getPrisma().experiment.findUnique({
    where: { id },
    include: { variants: { orderBy: { key: 'asc' }, include: { metrics: true } } },
  });
  if (!experiment) throw notFound('Experiment');

  const variants = experiment.variants.map((variant): VariantReportDto => {
    const totals = sumRaw(variant.metrics);
    const computed = computeMetrics(totals);
    return {
      variant_id: variant.id,
      key: variant.key,
      name: variant.name,
      impressions: totals.impressions,
      clicks: totals.clicks,
      conversions: totals.conversions,
      spend_cents: totals.spendCents,
      revenue_cents: totals.revenueCents,
      ctr: computed.ctr,
      cpc_cents: computed.cpcCents,
      cr: computed.cr,
      cpa_cents: computed.cpaCents,
      roas: computed.roas,
    };
  });

  return { experiment_id: experiment.id, primary_metric: experiment.primaryMetric, variants };
}
