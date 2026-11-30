# This tests a specific use case. The strategy we use to implement this may evolve, in which case we will update this test
Feature: Staff Evaluation survey completion
    Background:
        Given I have cleared all existing surveys
        And The survey in the fixture file "import-staff-evaluation.data.json" has been imported

    # These are currently completed anonymously, but eventually we will open the surveys to a known employee (only supervisors will have view permissions)
    Scenario: As an employee completing a staff evaluation survey
        Given I am logged in as an admin
        And I am on the survey management index page
        And I follow the link to the survey named "DSS Staff Evaluation 2026 Draft"
        And I begin the command with label "Open to Anonymous Participant"
        # TODO Reword this button's label
        And I submit the command "Open for Anonymous Individual"
        And I am on the survey response page
        When I begin the survey "DSS Staff Evaluation 2026 Draft"
        # Yellow a 6 b 3 c 2 d 1 (22)
        And I answer question "Y1" by choosing option "a"
        And I answer question "Y2" by choosing option "b"
        And I answer question "Y3" by choosing option "a"
        And I answer question "Y4" by choosing option "b"
        And I answer question "Y5" by choosing option "c"
        And I answer question "Y6" by choosing option "a"
        And I answer question "Y7" by choosing option "d"
        And I answer question "Y8" by choosing option "a"
        And I answer question "Y9" by choosing option "b"
        And I answer question "Y10" by choosing option "a"
        And I answer question "Y11" by choosing option "a"
        And I answer question "Y12" by choosing option "c"

        # Red a 3 b 3 c 2 d 3 (27)
        And I answer question "R1" by choosing option "d"
        And I answer question "R2" by choosing option "a"
        And I answer question "R3" by choosing option "a"
        And I answer question "R4" by choosing option "b"
        And I answer question "R5" by choosing option "d"
        And I answer question "R6" by choosing option "c"
        And I answer question "R7" by choosing option "d"
        And I answer question "R8" by choosing option "a"
        And I answer question "R9" by choosing option "c"
        And I answer question "R10" by choosing option "b"
        And I answer question "R11" by choosing option "b"

        # Black a 4 b 4 c 0 d 3 (24)
        And I answer question "B1" by choosing option "a"
        And I answer question "B2" by choosing option "b"
        And I answer question "B3" by choosing option "d"
        And I answer question "B4" by choosing option "a"
        And I answer question "B5" by choosing option "b"
        And I answer question "B6" by choosing option "d"
        And I answer question "B7" by choosing option "a"
        And I answer question "B8" by choosing option "b"
        And I answer question "B9" by choosing option "d"
        And I answer question "B10" by choosing option "a"
        And I answer question "B11" by choosing option "b"

        # White a 12 b 0 c 0 d 0 (12)
        And I answer question "W1" by choosing option "a"
        And I answer question "W2" by choosing option "a"
        And I answer question "W3" by choosing option "a"
        And I answer question "W4" by choosing option "a"
        And I answer question "W5" by choosing option "a"
        And I answer question "W6" by choosing option "a"
        And I answer question "W7" by choosing option "a"
        And I answer question "W8" by choosing option "a"
        And I answer question "W9" by choosing option "a"
        And I answer question "W10" by choosing option "a"
        And I answer question "W11" by choosing option "a"
        And I answer question "W12" by choosing option "a"
        And I submit the survey
# TODO Ensure the user can view the result and check the values

