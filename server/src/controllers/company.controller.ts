import type { Request, RequestHandler, Response } from 'express';
import { companyService } from '../services/company.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type {
  CompanyListQuery,
  CreateCompanyInput,
  UpdateCompanyInput,
} from '../validators/company.validator.js';

export const listCompanies: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = req.query as unknown as CompanyListQuery;
  const result = await companyService.listPublic(page, limit);
  res.status(200).json({ data: result });
});

export const listMyCompanies: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const companies = await companyService.listMine(req.user);
  res.status(200).json({ data: { items: companies } });
});

export const getCompany: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const company = await companyService.getById(id);
  res.status(200).json({ data: { company } });
});

export const createCompany: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const input = req.body as CreateCompanyInput;
  const company = await companyService.create(input, req.user);
  res.status(201).json({ data: { company } });
});

export const updateCompany: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const id = Number(req.params.id);
  const input = req.body as UpdateCompanyInput;
  const company = await companyService.update(id, input, req.user);
  res.status(200).json({ data: { company } });
});

export const deleteCompany: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const id = Number(req.params.id);
  await companyService.remove(id, req.user);
  res.status(200).json({ data: { message: 'Company deleted successfully' } });
});
