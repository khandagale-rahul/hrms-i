# A record's validation errors as { errors: { field: [messages] } }, keyed by the names the
# API takes: an association's error ("country must exist") goes under its id ("country_id").
class ValidationErrorsSerializer
  def initialize(record)
    @record = record
  end

  def as_json(*)
    errors = @record.errors.to_hash.transform_keys do |attribute|
      @record.class.reflect_on_association(attribute)&.foreign_key || attribute.to_s
    end
    { errors: }
  end
end
