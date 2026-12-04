# The fixed lists the UI picks from: filter dropdowns now, the employee form later.
class ReferenceDataSerializer
  def initialize(countries:, departments:, job_titles:)
    @countries = countries
    @departments = departments
    @job_titles = job_titles
  end

  def as_json(*)
    {
      countries: @countries.map { { id: it.id, code: it.code, name: it.name, currency: it.currency.code } },
      departments: @departments.map { { id: it.id, name: it.name } },
      job_titles: @job_titles.map { { id: it.id, name: it.name } }
    }
  end
end
