import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { AuthWorkspace } from '../../common/decorators/auth-workspace.decorator';
import { User, Workspace } from '@docmost/db/types/entity.types';
import { PageVerificationService } from './page-verification.service';
import { PageVerificationChangesService } from './page-verification-changes.service';
import { RequireFeature } from '../common/decorators/require-feature.decorator';
import { Feature } from '../../common/features';
import { PageIdDto } from '../../core/page/dto/page.dto';
import {
  ListVerificationsDto,
  RejectApprovalDto,
  RejectReviewDto,
  SetupVerificationDto,
  UpdateVerificationDto,
  VerifyDto,
} from './dto/page-verification.dto';

@UseGuards(JwtAuthGuard)
@Controller('pages')
export class PageVerificationController {
  constructor(
    private readonly pageVerificationService: PageVerificationService,
    private readonly changesService: PageVerificationChangesService,
  ) {}

  @HttpCode(HttpStatus.OK)
  @Post('verification-revision')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async revision(@Body() body: PageIdDto, @AuthUser() user: User) {
    return this.changesService.getRevision(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verification-changes')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async changes(@Body() body: PageIdDto, @AuthUser() user: User) {
    return this.changesService.getChanges(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verification-info')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async info(@Body() body: PageIdDto, @AuthUser() user: User) {
    return this.pageVerificationService.getInfo(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('create-verification')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async setup(
    @Body() body: SetupVerificationDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    await this.changesService.assertFresh(
      body.pageId,
      body.reviewRevision,
      user,
    );
    await this.pageVerificationService.setup(body, user, workspace.id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('update-verification')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async update(
    @Body() body: UpdateVerificationDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.update(body, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('delete-verification')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async remove(@Body() body: PageIdDto, @AuthUser() user: User) {
    await this.pageVerificationService.remove(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async verify(@Body() body: VerifyDto, @AuthUser() user: User) {
    await this.changesService.assertFresh(
      body.pageId,
      body.reviewRevision,
      user,
    );
    await this.pageVerificationService.verify(body.pageId, user);
    await this.changesService.recordBaseline(body.pageId, 'verified', user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('submit-for-approval')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async submitForApproval(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.submitForApproval(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reject-approval')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async rejectApproval(
    @Body() body: RejectApprovalDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.rejectApproval(body, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('mark-obsolete')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async markObsolete(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.markObsolete(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verifications')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async list(
    @Body() body: ListVerificationsDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const { spaceIds, verifierId, type, ...pagination } = body;
    return this.pageVerificationService.list(
      workspace.id,
      user.id,
      pagination,
      { spaceIds, verifierId, type },
    );
  }

  @HttpCode(HttpStatus.OK)
  @Post('submit-for-review')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async submitForReview(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.submit(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('approve-review')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async approveReview(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.approve(body.pageId, user);
    await this.changesService.recordBaseline(body.pageId, 'verified', user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reject-review')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async rejectReview(
    @Body() body: RejectReviewDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.reject(body, user);
    await this.changesService.recordBaseline(body.pageId, 'rejected', user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('request-clarification')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async requestClarification(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    await this.pageVerificationService.requestClarification(body.pageId, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('review-payload')
  @RequireFeature(Feature.PAGE_VERIFICATION)
  async reviewPayload(
    @Body() body: PageIdDto,
    @AuthUser() user: User,
  ) {
    return this.pageVerificationService.getReviewPayload(body.pageId, user);
  }
}
