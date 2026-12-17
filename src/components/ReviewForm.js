// A member's star rating + comment for a coach, a course or a nutritionist (approved by the gym).
import { useState } from 'react';
import { View } from 'react-native';
import { catalogService } from '../services/catalogService';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { tl } from '../i18n';
import { Card, Txt, Stars, Field, Button, Notice, Icon, Row, C, S } from '../ui';
import { toast } from '../ui/feedback';

export default function ReviewForm({ target, onSaved, send, heading, placeholder }) {
  const mine = target.my_review;
  const [rating, setRating] = useState(mine?.rating || 0);
  const [comment, setComment] = useState(mine?.comment || '');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  if (!target.can_review) {
    return target.review_hint ? <Row gap={6} style={{ marginBottom: S.sm }}><Icon name="info" size={16} /><Txt color={C.onSurfaceVariant} style={{ flex: 1 }}>{tl(target.review_hint)}</Txt></Row> : null;
  }
  const submit = async () => {
    const found = {};
    if (!rating) found.rating = tl('Choose a rating from 1 to 5 stars.');
    if (comment.trim().length > 1000) found.comment = tl('Keep your review under 1000 characters.');
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { rating, comment: comment.trim() };
      await (send ? send(body) : catalogService.reviewTrainer(target.id, body));
      toast.success(tl('Thanks! Your review will show once the gym approves it.'), { duration: 6000 });
      onSaved?.();
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err, tl('Couldn’t save your review.'))); } finally { setBusy(false); }
  };
  return (
    <Card style={{ gap: S.sm, marginBottom: S.md }}>
      <Txt v="titleMd">{mine ? tl('Your review') : heading || tl('Rate your coach')}</Txt>
      {mine?.status === 'pending' ? <Notice tone="warn">{tl('Waiting for the gym to approve it — only you can see it for now.')}</Notice> : null}
      {mine?.status === 'rejected' ? <Notice tone="bad">{tl('The gym didn’t approve this review. You can edit it and send it again.')}</Notice> : null}
      <Stars value={rating} size={30} onChange={(n) => { setRating(n); setErrors((x) => ({ ...x, rating: '' })); }} />
      {errors.rating ? <Txt color={C.error} style={{ fontSize: 12 }}>{errors.rating}</Txt> : null}
      <Field value={comment} onChangeText={(v) => { setComment(v); setErrors((x) => ({ ...x, comment: '' })); }} multiline maxLength={1050}
        placeholder={placeholder || tl('What was training with them like? (optional)')} error={errors.comment} hint={`${comment.length}/1000`} />
      <Button title={busy ? tl('Saving…') : mine ? tl('Update review') : tl('Post review')} loading={busy} onPress={submit} />
    </Card>
  );
}

export function ReviewList({ reviews }) {
  if (!reviews?.length) return <Txt color={C.onSurfaceVariant}>{tl('No reviews yet.')}</Txt>;
  return (
    <View style={{ gap: S.sm }}>
      {reviews.map((r) => (
        <Card key={r.id} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}><Stars value={r.rating} size={14} /><Txt v="labelMd" color={C.onSurfaceVariant}>{r.member_name}</Txt></Row>
          {r.comment ? <Txt>{r.comment}</Txt> : null}
          {r.reply ? <Txt color={C.primary} style={{ fontSize: 12 }}>↳ {r.reply}</Txt> : null}
        </Card>
      ))}
    </View>
  );
}
