import { Controller, ForbiddenException, Get, Module, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches } from 'class-validator';
import type { Response } from 'express';
import { fechaLocal } from '../comun/fechas.js';
import { Roles, UsuarioActual, type UsuarioToken } from '../comun/seguridad/seguridad.js';
import { SedesModule } from '../sedes/sedes.module.js';
import { ReportesService } from './reportes.service.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

class PanelQuery {
  @IsOptional()
  @Matches(FECHA, { message: 'fecha debe tener el formato AAAA-MM-DD' })
  fecha?: string;

  /** Solo para el administrador; el gestor ve siempre su sede. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sedeId?: number;
}

class ReporteQuery {
  @Matches(FECHA, { message: 'desde debe tener el formato AAAA-MM-DD' })
  desde!: string;

  @Matches(FECHA, { message: 'hasta debe tener el formato AAAA-MM-DD' })
  hasta!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sedeId?: number;

  @IsOptional()
  @IsIn(['json', 'csv'])
  formato?: 'json' | 'csv';
}

@ApiTags('reportes')
@ApiBearerAuth()
@Controller()
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('panel/sede')
  @Roles('GESTOR', 'ADMIN')
  @ApiOperation({
    summary: 'Panel de sede: indicadores del día, ocupación por hora, agenda y espacios',
  })
  panel(@UsuarioActual() u: UsuarioToken, @Query() q: PanelQuery) {
    const sedeId = u.rol === 'GESTOR' ? u.sedeId : (q.sedeId ?? 1);
    if (!sedeId) throw new ForbiddenException('Tu usuario no tiene sede asignada');
    return this.reportes.panelSede(sedeId, q.fecha ?? fechaLocal(new Date(), 'Europe/Madrid'));
  }

  @Get('reportes/ocupacion')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Ocupación e ingresos por sede, tipo, franja y día (?formato=csv para exportar)',
  })
  async ocupacion(@Query() q: ReporteQuery, @Res({ passthrough: true }) res: Response) {
    if (q.formato === 'csv') {
      res
        .type('text/csv')
        .setHeader(
          'Content-Disposition',
          `attachment; filename="ocupacion_${q.desde}_${q.hasta}.csv"`,
        );
      return this.reportes.ocupacionCsv(q.desde, q.hasta, q.sedeId);
    }
    return this.reportes.ocupacion(q.desde, q.hasta, q.sedeId);
  }
}

/** Módulo de reportes (RF-16). */
@Module({
  imports: [SedesModule],
  controllers: [ReportesController],
  providers: [ReportesService],
})
export class ReportesModule {}
