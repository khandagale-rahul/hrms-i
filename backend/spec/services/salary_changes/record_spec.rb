require "rails_helper"

RSpec.describe SalaryChanges::Record do
  let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1), current_salary: "50000.00") }

  before { create(:salary_change, employee:, amount: "50000.00", effective_on: Date.new(2024, 3, 1)) }

  def record(amount: "55000.00", effective_on: "2025-04-01", on: employee)
    described_class.new(on, amount:, effective_on:)
  end

  it "saves the change and makes it the current salary", :aggregate_failures do
    expect(record.call).to be(true)
    expect(employee.salary_changes.order(:effective_on).pluck(:effective_on, :amount))
      .to eq([ [ Date.new(2024, 3, 1), BigDecimal("50000") ], [ Date.new(2025, 4, 1), BigDecimal("55000") ] ])
    expect(employee.reload.current_salary).to eq(BigDecimal("55000"))
  end

  it "accepts today" do
    expect(record(effective_on: Date.current.iso8601).call).to be(true)
  end

  it "accepts today in Kolkata when it is still yesterday in UTC" do
    travel_to(Time.utc(2026, 3, 1, 20, 0)) do
      expect(record(effective_on: "2026-03-02").call).to be(true)
    end
  end

  it "keeps a newer current salary when the change is back-dated", :aggregate_failures do
    record(amount: "60000.00", effective_on: "2025-06-01").call

    expect(record(amount: "55000.00", effective_on: "2024-09-01").call).to be(true)
    expect(employee.reload.current_salary).to eq(BigDecimal("60000"))
    expect(employee.salary_changes.count).to eq(3)
  end

  it "reads the employee under a lock, so a change from an outdated copy still sees the leaving date" do
    outdated = Employee.find(employee.id)
    employee.update!(status: "left", left_on: Date.new(2025, 1, 31))

    expect(record(on: outdated, effective_on: "2025-04-01").call).to be(false)
  end

  shared_examples "a rejected change" do |field, message|
    it "returns the #{field} error and saves nothing", :aggregate_failures do
      expect(recording.call).to be(false)
      expect(recording.salary_change.errors[field]).to eq([ message ])
      expect(employee.salary_changes.count).to eq(1)
      expect(employee.reload.current_salary).to eq(BigDecimal("50000"))
    end
  end

  context "when the date is before the hire date" do
    let(:recording) { record(effective_on: "2024-02-29") }

    it_behaves_like "a rejected change", :effective_on, "must be on or after the hire date (1 March 2024)"
  end

  context "when the date is in the future" do
    let(:recording) { record(effective_on: Date.current.tomorrow.iso8601) }

    it_behaves_like "a rejected change", :effective_on, "can't be in the future"
  end

  context "when the date already has a salary change" do
    let(:recording) { record(effective_on: "2024-03-01") }

    it_behaves_like "a rejected change", :effective_on, "already has a salary change on this date"
  end

  context "when the date is missing" do
    let(:recording) { record(effective_on: "") }

    it_behaves_like "a rejected change", :effective_on, "can't be blank"
  end

  context "when the amount is not positive" do
    let(:recording) { record(amount: "0") }

    it_behaves_like "a rejected change", :amount, "must be greater than 0"
  end

  context "when the amount is missing" do
    let(:recording) { record(amount: "") }

    it_behaves_like "a rejected change", :amount, "can't be blank"
  end

  context "when the employee has left" do
    before { employee.update!(status: "left", left_on: Date.new(2025, 6, 30)) }

    it "accepts a back-dated change up to the leaving date" do
      expect(record(effective_on: "2025-06-30").call).to be(true)
    end

    context "when the date is after the leaving date" do
      let(:recording) { record(effective_on: "2025-07-01") }

      it_behaves_like "a rejected change", :effective_on, "must be on or before the leaving date (30 June 2025)"
    end
  end

  context "when a duplicate date gets past the validation" do
    # A writer that skips the employee lock: the unique index stops the insert.
    let(:recording) { record(effective_on: "2024-03-01") }

    before do
      allow(SalaryChange).to receive(:new).and_wrap_original do |original, *args|
        original.call(*args).tap { |change| allow(change).to receive(:valid?).and_return(true) }
      end
    end

    it_behaves_like "a rejected change", :effective_on, "already has a salary change on this date"
  end

  it "updates only the salary, even when another employee rule no longer holds", :aggregate_failures do
    employee.update_column(:email, "not-an-email")

    expect(record.call).to be(true)
    expect(employee.reload.current_salary).to eq(BigDecimal("55000"))
  end
end
